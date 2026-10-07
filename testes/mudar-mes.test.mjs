import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { moverFaturaSchema } from '../functions/_faturas.ts';
import { mudarMesDaFatura } from '../functions/_mudarMes.ts';
import { criarD1DeTeste } from './d1-de-teste.mjs';

/** Registro salvo no histórico, com uma transação. */
function salvarMes(db, { usuario, mes, id = `${usuario}-${mes}`, descricao = 'IFOOD', centavos = 1000 }) {
  db.sqlite
    .prepare(
      `INSERT INTO "fatura" ("id","userId","mesRef","totalCentavos","ganhos","criadoEm","atualizadoEm")
       VALUES (?,?,?,?,'[]','x','x')`
    )
    .run(id, usuario, mes, centavos);
  db.sqlite
    .prepare(
      `INSERT INTO "transacao" ("id","faturaId","userId","descricao","valorCentavos","categoria","origem","banco")
       VALUES (?,?,?,?,?,'Alimentação','fatura','Nubank')`
    )
    .run(`t-${id}`, id, usuario, descricao, centavos);
}

const meses = (db, usuario) =>
  db.sqlite
    .prepare(`SELECT "mesRef" FROM "fatura" WHERE "userId" = ? ORDER BY "mesRef"`)
    .all(usuario)
    .map((r) => r.mesRef);

const descricoesDoMes = (db, usuario, mes) =>
  db.sqlite
    .prepare(
      `SELECT t."descricao" FROM "transacao" t JOIN "fatura" f ON f."id" = t."faturaId"
        WHERE f."userId" = ? AND f."mesRef" = ?`
    )
    .all(usuario, mes)
    .map((r) => r.descricao);

describe('mudar o mês de um registro do histórico', () => {
  let db;
  beforeEach(() => {
    db = criarD1DeTeste();
    for (const id of ['ana', 'bia']) {
      db.sqlite.prepare(`INSERT INTO "user" ("id","name","email") VALUES (?,?,?)`).run(id, id, `${id}@x`);
    }
  });

  test('muda para um mês vazio, levando os gastos junto', async () => {
    salvarMes(db, { usuario: 'ana', mes: '2026-08' });
    assert.equal(await mudarMesDaFatura(db, 'ana', '2026-08', '2026-09', false), 'ok');
    assert.deepEqual(meses(db, 'ana'), ['2026-09']);
    assert.deepEqual(descricoesDoMes(db, 'ana', '2026-09'), ['IFOOD']);
  });

  test('mês novo ocupado: sem confirmar, nada muda', async () => {
    salvarMes(db, { usuario: 'ana', mes: '2026-08', descricao: 'AGOSTO' });
    salvarMes(db, { usuario: 'ana', mes: '2026-09', descricao: 'SETEMBRO' });
    assert.equal(await mudarMesDaFatura(db, 'ana', '2026-08', '2026-09', false), 'mes-ocupado');
    assert.deepEqual(meses(db, 'ana'), ['2026-08', '2026-09']);
    assert.deepEqual(descricoesDoMes(db, 'ana', '2026-09'), ['SETEMBRO']);
  });

  test('mês novo ocupado: confirmando, o registro antigo daquele mês sai e este fica no lugar', async () => {
    salvarMes(db, { usuario: 'ana', mes: '2026-08', descricao: 'AGOSTO' });
    salvarMes(db, { usuario: 'ana', mes: '2026-09', descricao: 'SETEMBRO' });
    assert.equal(await mudarMesDaFatura(db, 'ana', '2026-08', '2026-09', true), 'ok');
    assert.deepEqual(meses(db, 'ana'), ['2026-09']);
    assert.deepEqual(descricoesDoMes(db, 'ana', '2026-09'), ['AGOSTO']);
    // As transações do registro substituído não ficam órfãs.
    assert.equal(db.sqlite.prepare(`SELECT COUNT(*) AS n FROM "transacao"`).get().n, 1);
  });

  test('só mexe nos registros de quem está logado', async () => {
    salvarMes(db, { usuario: 'ana', mes: '2026-08' });
    salvarMes(db, { usuario: 'bia', mes: '2026-09', descricao: 'DA BIA' });
    // A Bia não consegue mudar o mês da Ana...
    assert.equal(await mudarMesDaFatura(db, 'bia', '2026-08', '2026-10', false), 'nao-encontrada');
    // ...e a Ana substituir "setembro" não apaga o setembro da Bia.
    assert.equal(await mudarMesDaFatura(db, 'ana', '2026-08', '2026-09', true), 'ok');
    assert.deepEqual(descricoesDoMes(db, 'bia', '2026-09'), ['DA BIA']);
    assert.deepEqual(meses(db, 'ana'), ['2026-09']);
  });

  test('o resumo de pagamentos é refeito para o mês novo (despesas fixas dependem do mês)', async () => {
    salvarMes(db, { usuario: 'ana', mes: '2026-08' });
    db.sqlite
      .prepare(
        `INSERT INTO "despesaFixa" ("id","userId","descricao","valorCentavos","categoria","inicioMes","fimMes","criadoEm")
         VALUES ('f1','ana','Aluguel',150000,'Casa/Moradia','2026-09',NULL,'x')`
      )
      .run();
    await mudarMesDaFatura(db, 'ana', '2026-08', '2026-09', false);
    const f = db.sqlite.prepare(`SELECT "pagamentosTotal" FROM "fatura" WHERE "userId" = 'ana'`).get();
    // Nubank + o aluguel, que só vale a partir de setembro.
    assert.equal(f.pagamentosTotal, 2);
  });

  test('validação: mês novo no formato AAAA-MM; substituir é falso se não vier', () => {
    assert.deepEqual(moverFaturaSchema.parse({ novoMes: '2026-09' }), { novoMes: '2026-09', substituir: false });
    assert.equal(moverFaturaSchema.safeParse({ novoMes: '2026-13' }).success, false);
    assert.equal(moverFaturaSchema.safeParse({ novoMes: '09/2026' }).success, false);
  });
});
