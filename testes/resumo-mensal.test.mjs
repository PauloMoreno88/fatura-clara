import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { faturaEntradaSchema } from '../functions/_faturas.ts';
import { substituirMes } from '../functions/_salvarFatura.ts';
import {
  LIMITE_DIARIO,
  devolverGeracao,
  diaDeHoje,
  gerarResumo,
  lerAgregados,
  montarAgregados,
  montarCorpoDoPedido,
  reservarGeracao,
  validarResumo,
} from '../functions/_resumo.ts';
import { criarD1DeTeste } from './d1-de-teste.mjs';

const linha = (categoria, centavos, extra = {}) => ({
  categoria,
  centavos,
  quantidade: 1,
  centavosEmParcelas: 0,
  ...extra,
});

describe('agregados do resumo', () => {
  test('total, categorias em ordem de peso, ganhos, parcelas e quantidade', () => {
    const a = montarAgregados({
      mes: '2026-09',
      linhas: [
        linha('Alimentação', 30000, { quantidade: 4 }),
        linha('Mercado', 50000, { quantidade: 2, centavosEmParcelas: 20000 }),
      ],
      ganhosJson: JSON.stringify([{ descricao: 'Salário', valor: 3000 }, { descricao: 'Extra', valor: 500 }]),
    });
    assert.equal(a.total, 800);
    assert.equal(a.quantidadeDeGastos, 6);
    assert.equal(a.ganhos, 3500);
    assert.equal(a.totalEmParcelas, 200);
    assert.deepEqual(a.porCategoria.map((c) => c.categoria), ['Mercado', 'Alimentação']);
    assert.equal(a.mesAnterior, undefined);
    assert.equal(a.porCategoria[0].variacaoPercentual, undefined);
  });

  test('variação em relação ao mês salvo anterior, por categoria e no total', () => {
    const a = montarAgregados({
      mes: '2026-09',
      linhas: [linha('Alimentação', 15000), linha('Lazer', 10000)],
      ganhosJson: '[]',
      anterior: { mes: '2026-08', linhas: [linha('Alimentação', 10000)] },
    });
    const por = Object.fromEntries(a.porCategoria.map((c) => [c.categoria, c.variacaoPercentual]));
    assert.equal(por['Alimentação'], 50);
    // Categoria que não existia antes: sem base para o percentual.
    assert.equal(por['Lazer'], undefined);
    assert.deepEqual(a.mesAnterior, { mes: '2026-08', total: 100, variacaoPercentual: 150 });
  });

  test('categoria desconhecida vira "Outros" e coluna de ganhos corrompida soma zero', () => {
    const a = montarAgregados({ mes: '2026-09', linhas: [linha('Antiga', 1000)], ganhosJson: 'lixo' });
    assert.deepEqual(a.porCategoria.map((c) => c.categoria), ['Outros']);
    assert.equal(a.ganhos, 0);
  });
});

describe('agregados lidos do D1', () => {
  let db;
  beforeEach(() => {
    db = criarD1DeTeste();
    for (const id of ['ana', 'bia']) {
      db.sqlite.prepare(`INSERT INTO "user" ("id","name","email") VALUES (?,?,?)`).run(id, id, `${id}@x`);
    }
  });

  const entrada = (competencia, transacoes) =>
    faturaEntradaSchema.parse({ competencia, transacoes, ganhos: [{ descricao: 'Salário', valor: 2000 }] });
  const gasto = (extra = {}) => ({
    descricao: 'LOJA SECRETA DA ANA',
    valor: 100,
    categoria: 'Compras/Varejo',
    origem: 'fatura',
    banco: 'Nubank',
    ...extra,
  });

  test('usa o mês salvo imediatamente anterior e só os dados da própria pessoa', async () => {
    await substituirMes(db, 'ana', entrada('2026-07', [gasto({ valor: 999 })]));
    await substituirMes(db, 'ana', entrada('2026-08', [gasto({ valor: 100 })]));
    await substituirMes(db, 'bia', entrada('2026-08', [gasto({ valor: 5000 })]));
    await substituirMes(
      db,
      'ana',
      entrada('2026-09', [
        gasto({ valor: 150 }),
        gasto({ valor: 60, categoria: 'Lazer', parcelamento: { parcelaAtual: 2, parcelaTotal: 6 } }),
      ])
    );
    const a = await lerAgregados(db, 'ana', '2026-09');
    assert.equal(a.total, 210);
    assert.equal(a.totalEmParcelas, 60);
    assert.equal(a.ganhos, 2000);
    assert.equal(a.mesAnterior.mes, '2026-08');
    assert.equal(a.mesAnterior.total, 100);
    assert.equal(await lerAgregados(db, 'bia', '2026-09'), null);
  });

  test('o pedido ao Gemini não carrega descrição, loja, banco nem nome de pessoa', async () => {
    await substituirMes(
      db,
      'ana',
      entrada('2026-09', [
        gasto({ descricao: 'IFOOD *RESTAURANTE DO ZE', cobrarDe: 'Maria Souza', banco: 'Banco Secreto' }),
      ])
    );
    const corpo = JSON.stringify(montarCorpoDoPedido(await lerAgregados(db, 'ana', '2026-09')));
    for (const proibido of ['IFOOD', 'RESTAURANTE', 'ZE', 'Maria', 'Souza', 'Banco Secreto', 'Nubank', 'Salário']) {
      assert.ok(!corpo.includes(proibido), `vazou: ${proibido}`);
    }
    // O que deve ir: o mês, as categorias e os números.
    assert.ok(corpo.includes('2026-09') && corpo.includes('Compras/Varejo'));
  });

  test('pedido sem thinkingConfig, com schema e temperatura baixa', () => {
    const corpo = montarCorpoDoPedido(montarAgregados({ mes: '2026-09', linhas: [], ganhosJson: '[]' }));
    assert.equal(corpo.generationConfig.thinkingConfig, undefined);
    assert.equal(corpo.generationConfig.responseSchema.required[0], 'resumo');
    assert.ok(corpo.generationConfig.temperature <= 0.5);
  });

  test('salvar de novo o mesmo mês não perde o resumo', async () => {
    assert.equal(await substituirMes(db, 'ana', entrada('2026-09', [gasto()])), null);
    db.sqlite
      .prepare(`UPDATE "fatura" SET "resumo" = 'Resumo antigo do mês.', "resumoGeradoEm" = 'ontem' WHERE "userId" = 'ana'`)
      .run();

    const anterior = await substituirMes(db, 'ana', entrada('2026-09', [gasto({ valor: 1 })]));
    assert.equal(anterior.resumo, 'Resumo antigo do mês.');
    const f = db.sqlite.prepare(`SELECT "resumo","resumoGeradoEm" FROM "fatura" WHERE "userId" = 'ana'`).get();
    assert.equal(f.resumo, 'Resumo antigo do mês.');
    assert.equal(f.resumoGeradoEm, 'ontem');
  });
});

describe('validação da resposta do modelo', () => {
  const bom = 'Em setembro você gastou R$ 800,00, a maior parte em Mercado. Alimentação subiu 50% sobre agosto.';

  test('aceita o texto, tira quebras de linha e marcações', () => {
    assert.equal(validarResumo(JSON.stringify({ resumo: `**${bom}**\n` })), bom);
  });

  test('recusa o que não é JSON, não tem o campo ou tem tamanho absurdo', () => {
    assert.throws(() => validarResumo('texto solto'));
    assert.throws(() => validarResumo(JSON.stringify({ outro: bom })));
    assert.throws(() => validarResumo(JSON.stringify({ resumo: 42 })));
    assert.throws(() => validarResumo(JSON.stringify({ resumo: 'curto' })));
    assert.throws(() => validarResumo(JSON.stringify({ resumo: 'a'.repeat(2000) })));
  });
});

describe('geração com o Gemini', () => {
  const agregados = montarAgregados({ mes: '2026-09', linhas: [linha('Mercado', 1000)], ganhosJson: '[]' });
  const texto = 'Em setembro você gastou R$ 10,00, tudo em Mercado. Foi um mês tranquilo para o cartão.';
  const ok = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ resumo: texto }) }] } }] }));

  test('em 503 tenta de novo com o outro modelo e devolve o texto', async () => {
    const urls = [];
    const buscar = async (url) => {
      urls.push(url);
      return urls.length === 1 ? new Response('{}', { status: 503 }) : ok();
    };
    // Sem esperar de verdade entre as tentativas.
    const original = globalThis.setTimeout;
    globalThis.setTimeout = (f) => original(f, 0);
    try {
      assert.equal(await gerarResumo(agregados, 'chave', 'gemini-flash-lite-latest', buscar), texto);
    } finally {
      globalThis.setTimeout = original;
    }
    assert.ok(urls[0].includes('gemini-flash-lite-latest'));
    assert.ok(urls[1].includes('gemini-flash-latest:'));
  });

  test('erro que não vale nova tentativa (403) sobe na hora', async () => {
    let chamadas = 0;
    const buscar = async () => {
      chamadas++;
      return new Response('{}', { status: 403 });
    };
    await assert.rejects(gerarResumo(agregados, 'chave', undefined, buscar));
    assert.equal(chamadas, 1);
  });
});

describe('limite diário', () => {
  let db;
  beforeEach(() => {
    db = criarD1DeTeste();
    for (const id of ['ana', 'bia']) {
      db.sqlite.prepare(`INSERT INTO "user" ("id","name","email") VALUES (?,?,?)`).run(id, id, `${id}@x`);
    }
  });

  test('libera até o limite e recusa a partir dele', async () => {
    for (let i = 0; i < LIMITE_DIARIO; i++) assert.equal(await reservarGeracao(db, 'ana', '2026-10-08'), true);
    assert.equal(await reservarGeracao(db, 'ana', '2026-10-08'), false);
    const { quantidade } = db.sqlite.prepare(`SELECT "quantidade" FROM "resumoUso" WHERE "userId" = 'ana'`).get();
    assert.equal(quantidade, LIMITE_DIARIO);
  });

  test('o limite é por pessoa e por dia', async () => {
    assert.equal(await reservarGeracao(db, 'ana', '2026-10-08', 1), true);
    assert.equal(await reservarGeracao(db, 'ana', '2026-10-08', 1), false);
    assert.equal(await reservarGeracao(db, 'bia', '2026-10-08', 1), true);
    assert.equal(await reservarGeracao(db, 'ana', '2026-10-09', 1), true);
  });

  test('devolver a geração (falha da IA) libera de novo, sem passar de zero', async () => {
    assert.equal(await reservarGeracao(db, 'ana', '2026-10-08', 1), true);
    await devolverGeracao(db, 'ana', '2026-10-08');
    assert.equal(await reservarGeracao(db, 'ana', '2026-10-08', 1), true);
    await devolverGeracao(db, 'ana', '2026-10-08');
    await devolverGeracao(db, 'ana', '2026-10-08');
    const { quantidade } = db.sqlite.prepare(`SELECT "quantidade" FROM "resumoUso" WHERE "userId" = 'ana'`).get();
    assert.equal(quantidade, 0);
  });

  test('o dia é a data em UTC', () => {
    assert.equal(diaDeHoje(new Date('2026-10-08T23:59:00Z')), '2026-10-08');
  });
});
