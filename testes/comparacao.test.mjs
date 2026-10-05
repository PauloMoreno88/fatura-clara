import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { compararMeses, rotuloMesCurto } from '../src/lib/comparacao.ts';
import { agruparPorMes } from '../functions/_comparacao.ts';

describe('compararMeses', () => {
  const agosto = { competencia: '2026-08', total: 1000, porCategoria: { Mercado: 600, Lazer: 400 } };
  const setembro = {
    competencia: '2026-09',
    total: 1150,
    porCategoria: { Mercado: 500, Lazer: 400, Alimentação: 250 },
  };

  test('calcula a variação do total e a fração', () => {
    const v = compararMeses(agosto, setembro);
    assert.equal(v.delta, 150);
    assert.equal(v.fracao, 0.15);
  });

  test('ordena as categorias pela maior mudança em valor absoluto', () => {
    const v = compararMeses(agosto, setembro);
    assert.deepEqual(
      v.categorias.map((c) => c.categoria),
      ['Alimentação', 'Mercado']
    );
  });

  test('categoria nova não tem fração (sem base de comparação)', () => {
    const v = compararMeses(agosto, setembro);
    const nova = v.categorias.find((c) => c.categoria === 'Alimentação');
    assert.equal(nova.de, 0);
    assert.equal(nova.fracao, null);
    assert.equal(nova.delta, 250);
  });

  test('categoria que caiu tem delta negativo', () => {
    const v = compararMeses(agosto, setembro);
    const mercado = v.categorias.find((c) => c.categoria === 'Mercado');
    assert.equal(mercado.delta, -100);
    assert.ok(mercado.fracao < 0);
  });

  test('categoria sem mudança não aparece na lista', () => {
    const v = compararMeses(agosto, setembro);
    assert.equal(v.categorias.some((c) => c.categoria === 'Lazer'), false);
  });

  test('mês de origem zerado não divide por zero', () => {
    const vazio = { competencia: '2026-07', total: 0, porCategoria: {} };
    assert.equal(compararMeses(vazio, agosto).fracao, null);
  });
});

describe('rotuloMesCurto', () => {
  test('formata AAAA-MM', () => {
    assert.equal(rotuloMesCurto('2026-07'), 'jul/26');
    assert.equal(rotuloMesCurto('2027-12'), 'dez/27');
  });
  test('devolve o original quando inválido', () => {
    assert.equal(rotuloMesCurto('lixo'), 'lixo');
    assert.equal(rotuloMesCurto('2026-13'), '2026-13');
  });
});

describe('agruparPorMes (servidor)', () => {
  test('soma por mês e por categoria, em reais, ordenado por mês', () => {
    const meses = agruparPorMes([
      { mesRef: '2026-09', categoria: 'Mercado', centavos: 10050 },
      { mesRef: '2026-08', categoria: 'Mercado', centavos: 5000 },
      { mesRef: '2026-09', categoria: 'Lazer', centavos: 2500 },
    ]);
    assert.deepEqual(
      meses.map((m) => m.competencia),
      ['2026-08', '2026-09']
    );
    assert.equal(meses[1].total, 125.5);
    assert.deepEqual(meses[1].porCategoria, { Mercado: 100.5, Lazer: 25 });
  });

  test('categoria desconhecida vira Outros e não some do total', () => {
    const [mes] = agruparPorMes([{ mesRef: '2026-09', categoria: 'Inventada', centavos: 1000 }]);
    assert.equal(mes.total, 10);
    assert.deepEqual(mes.porCategoria, { Outros: 10 });
  });

  test('limita aos 24 meses mais recentes', () => {
    const linhas = Array.from({ length: 30 }, (_, i) => ({
      mesRef: `${2024 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`,
      categoria: 'Mercado',
      centavos: 100,
    }));
    const meses = agruparPorMes(linhas);
    assert.equal(meses.length, 24);
    assert.equal(meses.at(-1).competencia, '2026-06');
  });
});
