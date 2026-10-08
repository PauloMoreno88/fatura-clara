import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  compararComMedia,
  mediaDosTresMesesAnteriores,
  mesesSalvosAntes,
  montarResumo,
  placarDoMes,
  situacaoDaMeta,
} from '../src/lib/orcamento.ts';
import {
  definirMeta,
  mesDeOrcamentoValido,
  metasDoMes,
  orcamentoEntradaSchema,
} from '../functions/_orcamentos.ts';
import { criarD1DeTeste } from './d1-de-teste.mjs';

const mes = (competencia, porCategoria) => ({
  competencia,
  total: Object.values(porCategoria).reduce((a, b) => a + b, 0),
  porCategoria,
});

describe('situacaoDaMeta', () => {
  test('dentro, perto (>= 80%) e acima (> 100%)', () => {
    assert.equal(situacaoDaMeta(420, 1000).estado, 'dentro');
    assert.equal(situacaoDaMeta(799, 1000).estado, 'dentro');
    assert.equal(situacaoDaMeta(800, 1000).estado, 'perto');
    assert.equal(situacaoDaMeta(1000, 1000).estado, 'perto');
    assert.equal(situacaoDaMeta(1000.01, 1000).estado, 'acima');
  });

  test('calcula fração e restante', () => {
    const s = situacaoDaMeta(420, 500);
    assert.equal(Math.round(s.fracao * 100), 84);
    assert.equal(s.restante, 80);
    assert.equal(situacaoDaMeta(600, 500).restante, -100);
  });
});

describe('média dos 3 meses anteriores', () => {
  const salvos = [
    mes('2026-05', { Lazer: 100, Mercado: 600 }),
    mes('2026-06', { Lazer: 200, Mercado: 600 }),
    mes('2026-07', { Mercado: 600 }),
    mes('2026-08', { Lazer: 600, Mercado: 300 }),
  ];

  test('só existe com 3 meses salvos antes do exibido (o 4º é o primeiro)', () => {
    assert.equal(mediaDosTresMesesAnteriores(salvos, '2026-07'), null);
    assert.equal(mesesSalvosAntes(salvos, '2026-07'), 2);
    assert.notEqual(mediaDosTresMesesAnteriores(salvos, '2026-08'), null);
  });

  test('média simples dos 3 imediatamente anteriores; mês sem gasto conta 0', () => {
    const media = mediaDosTresMesesAnteriores(salvos, '2026-08');
    assert.equal(media.Lazer, 100); // (100 + 200 + 0) / 3
    assert.equal(media.Mercado, 600);
  });

  test('usa só os 3 mais recentes e ignora o próprio mês e os posteriores', () => {
    const media = mediaDosTresMesesAnteriores(salvos, '2026-09');
    assert.ok(Math.abs(media.Lazer - 800 / 3) < 1e-9); // (200 + 0 + 600) / 3, sem o mês 05
    assert.equal(media.Mercado, 500);
  });

  test('meses não consecutivos (saltos no histórico) contam como salvos', () => {
    const esparso = [
      mes('2026-01', { Lazer: 30 }),
      mes('2026-03', { Lazer: 60 }),
      mes('2026-06', { Lazer: 90 }),
    ];
    assert.equal(mediaDosTresMesesAnteriores(esparso, '2026-09').Lazer, 60);
  });
});

describe('compararComMedia', () => {
  test('acima, abaixo e na média', () => {
    assert.equal(compararComMedia(140, 100).sentido, 'acima');
    assert.equal(Math.round(compararComMedia(140, 100).fracao * 100), 40);
    assert.equal(compararComMedia(88, 100).sentido, 'abaixo');
    assert.equal(Math.round(compararComMedia(88, 100).fracao * 100), -12);
    assert.equal(compararComMedia(100.5, 100).sentido, 'na-media');
  });

  test('média zero não gera percentual', () => {
    const c = compararComMedia(50, 0);
    assert.equal(c.fracao, null);
    assert.equal(c.sentido, 'acima');
    assert.equal(compararComMedia(0, 0).sentido, 'na-media');
  });
});

describe('montarResumo e placarDoMes', () => {
  test('junta gasto, meta e média; quem passou da meta vem primeiro', () => {
    const itens = montarResumo(
      { Lazer: 600, Mercado: 900, Saúde: 0 },
      { Lazer: 500, Transporte: 200 },
      { Lazer: 400, Mercado: 900 }
    );
    assert.deepEqual(
      itens.map((i) => i.categoria),
      ['Lazer', 'Mercado', 'Transporte']
    );
    assert.equal(itens[0].meta.estado, 'acima');
    assert.equal(itens[0].media.sentido, 'acima');
    assert.equal(itens[1].meta, undefined);
    assert.equal(itens[1].media.sentido, 'na-media');
    assert.equal(itens[2].gasto, 0);
  });

  test('sem média (menos de 3 meses) nenhum item traz comparação', () => {
    const itens = montarResumo({ Lazer: 600 }, {}, null);
    assert.equal(itens[0].media, undefined);
  });

  test('placar conta metas estouradas, perto e acima da média', () => {
    const placar = placarDoMes(
      montarResumo(
        { Lazer: 600, Mercado: 900, Transporte: 90 },
        { Lazer: 500, Transporte: 100 },
        { Lazer: 400, Mercado: 300, Transporte: 90 }
      )
    );
    assert.deepEqual(placar.acimaDaMeta, ['Lazer']);
    assert.deepEqual(placar.pertoDaMeta, ['Transporte']);
    assert.deepEqual(
      placar.acimaDaMedia.map((a) => a.categoria),
      ['Mercado', 'Lazer']
    );
    assert.equal(placar.comMetas, 2);
  });
});

describe('validação', () => {
  test('mês e entrada', () => {
    assert.equal(mesDeOrcamentoValido('2026-09'), true);
    assert.equal(mesDeOrcamentoValido('2026-13'), false);
    assert.equal(mesDeOrcamentoValido(null), false);
    assert.equal(
      orcamentoEntradaSchema.safeParse({ categoria: 'Lazer', mes: '2026-09', valor: 500 })
        .success,
      true
    );
    assert.equal(
      orcamentoEntradaSchema.safeParse({
        categoria: 'Lazer',
        mes: '2026-09',
        valor: null,
      }).success,
      true
    );
    assert.equal(
      orcamentoEntradaSchema.safeParse({ categoria: 'Lazer', mes: '2026-09', valor: 0 })
        .success,
      false
    );
    assert.equal(
      orcamentoEntradaSchema.safeParse({ categoria: 'Lazer', mes: '2026-09', valor: -5 })
        .success,
      false
    );
    assert.equal(
      orcamentoEntradaSchema.safeParse({ categoria: 'Nada', mes: '2026-09', valor: 5 })
        .success,
      false
    );
  });
});

describe('metas no D1', () => {
  let db;
  beforeEach(() => {
    db = criarD1DeTeste();
    for (const id of ['ana', 'bia']) {
      db.sqlite
        .prepare(`INSERT INTO "user" ("id","name","email") VALUES (?,?,?)`)
        .run(id, id, `${id}@x`);
    }
  });

  test('a meta vale do mês em diante e meses antigos mantêm a da época', async () => {
    await definirMeta(db, 'ana', { categoria: 'Lazer', mes: '2026-10', valor: 500 });
    await definirMeta(db, 'ana', { categoria: 'Lazer', mes: '2026-12', valor: 300 });

    assert.deepEqual(await metasDoMes(db, 'ana', '2026-09'), {});
    assert.deepEqual(await metasDoMes(db, 'ana', '2026-10'), { Lazer: 500 });
    assert.deepEqual(await metasDoMes(db, 'ana', '2026-11'), { Lazer: 500 });
    assert.deepEqual(await metasDoMes(db, 'ana', '2026-12'), { Lazer: 300 });
    assert.deepEqual(await metasDoMes(db, 'ana', '2027-06'), { Lazer: 300 });
  });

  test('definir de novo no mesmo mês substitui (sem duplicar)', async () => {
    await definirMeta(db, 'ana', { categoria: 'Lazer', mes: '2026-10', valor: 500 });
    await definirMeta(db, 'ana', { categoria: 'Lazer', mes: '2026-10', valor: 450.5 });
    assert.deepEqual(await metasDoMes(db, 'ana', '2026-10'), { Lazer: 450.5 });
    const { n } = db.sqlite
      .prepare(`SELECT COUNT(*) AS n FROM "orcamentoCategoria"`)
      .get();
    assert.equal(Number(n), 1);
  });

  test('remover vale a partir do mês, sem apagar o passado', async () => {
    await definirMeta(db, 'ana', { categoria: 'Lazer', mes: '2026-10', valor: 500 });
    await definirMeta(db, 'ana', { categoria: 'Lazer', mes: '2026-12', valor: null });
    assert.deepEqual(await metasDoMes(db, 'ana', '2026-11'), { Lazer: 500 });
    assert.deepEqual(await metasDoMes(db, 'ana', '2026-12'), {});
    await definirMeta(db, 'ana', { categoria: 'Lazer', mes: '2027-02', valor: 200 });
    assert.deepEqual(await metasDoMes(db, 'ana', '2027-03'), { Lazer: 200 });
  });

  test('categorias independentes e isoladas por usuário', async () => {
    await definirMeta(db, 'ana', { categoria: 'Lazer', mes: '2026-10', valor: 500 });
    await definirMeta(db, 'ana', { categoria: 'Mercado', mes: '2026-11', valor: 900 });
    await definirMeta(db, 'bia', { categoria: 'Lazer', mes: '2026-10', valor: 50 });
    assert.deepEqual(await metasDoMes(db, 'ana', '2026-11'), {
      Lazer: 500,
      Mercado: 900,
    });
    assert.deepEqual(await metasDoMes(db, 'bia', '2026-11'), { Lazer: 50 });
  });
});
