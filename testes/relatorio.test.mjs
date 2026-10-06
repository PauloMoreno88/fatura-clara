import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { montarRelatorio, descricoesUnicas } from '../src/lib/relatorio.ts';
import { calcularAgregados, ordenarTransacoes } from '../src/lib/agregados.ts';

/** Monta um ResultadoExtracao mínimo para os testes. */
function extracao(transacoes, competencia = '2026-07') {
  return {
    transacoes,
    creditos: [],
    linhasIgnoradas: [],
    competencia,
    pareceFatura: true,
  };
}

const t = (descricao, valor, extra = {}) => ({
  descricao,
  valor,
  linhaOriginal: descricao,
  ...extra,
});

describe('descricoesUnicas', () => {
  test('remove repetições preservando a loja uma vez', () => {
    const r = descricoesUnicas(extracao([t('IFOOD', 10), t('IFOOD', 20), t('UBER', 5)]));
    assert.deepEqual(r.sort(), ['IFOOD', 'UBER']);
  });
});

describe('montarRelatorio', () => {
  test('aplica a categoria de cada descrição e soma o total', () => {
    const mapa = new Map([
      ['IFOOD', 'Alimentação'],
      ['UBER', 'Transporte'],
    ]);
    const r = montarRelatorio(extracao([t('IFOOD', 45.9), t('UBER', 23.4)]), mapa);

    assert.equal(r.transacoes.length, 2);
    assert.equal(r.totalGasto, 69.3);
    assert.equal(r.transacoes[0].categoria, 'Alimentação');
    assert.equal(r.transacoes[1].categoria, 'Transporte');
    assert.equal(r.transacoes[0].origem, 'fatura');
  });

  test('descrição sem categoria vira Outros', () => {
    const r = montarRelatorio(extracao([t('LOJA X', 10)]), new Map());
    assert.equal(r.transacoes[0].categoria, 'Outros');
  });

  test('monta a data ISO a partir de dia/mês e do ano da competência', () => {
    const r = montarRelatorio(
      extracao([t('IFOOD', 10, { dia: 14, mes: 6 })], '2026-07'),
      new Map([['IFOOD', 'Alimentação']])
    );
    assert.equal(r.transacoes[0].data, '2026-06-14');
  });

  test('transação sem dia/mês fica sem data', () => {
    const r = montarRelatorio(extracao([t('IFOOD', 10)]), new Map());
    assert.equal(r.transacoes[0].data, undefined);
  });

  test('preserva o parcelamento', () => {
    const r = montarRelatorio(
      extracao([
        t('MAGAZINE', 150, { parcelamento: { parcelaAtual: 3, parcelaTotal: 10 } }),
      ]),
      new Map()
    );
    assert.deepEqual(r.transacoes[0].parcelamento, { parcelaAtual: 3, parcelaTotal: 10 });
  });
});

describe('calcularAgregados', () => {
  const relatorio = {
    competencia: '2026-07',
    totalGasto: 300,
    ganhos: [],
    transacoes: [
      {
        id: '1',
        descricao: 'A',
        valor: 200,
        categoria: 'Mercado',
        origem: 'fatura',
      },
      {
        id: '2',
        descricao: 'B',
        valor: 70,
        categoria: 'Alimentação',
        origem: 'fatura',
      },
      {
        id: '3',
        descricao: 'C',
        valor: 30,
        categoria: 'Alimentação',
        origem: 'fatura',
      },
    ],
  };

  test('agrupa por categoria e ordena do maior para o menor', () => {
    const a = calcularAgregados(relatorio);
    assert.deepEqual(
      a.porCategoria.map((c) => c.categoria),
      ['Mercado', 'Alimentação']
    );
    assert.equal(a.porCategoria[0].total, 200);
    assert.equal(a.porCategoria[1].total, 100); // 70 + 30
    assert.equal(a.porCategoria[1].quantidade, 2);
  });

  test('a maior categoria é a de destaque, com a fração certa', () => {
    const a = calcularAgregados(relatorio);
    assert.equal(a.maiorCategoria.categoria, 'Mercado');
    assert.ok(Math.abs(a.maiorCategoria.fracao - 200 / 300) < 1e-9);
  });

  test('sem ganhos, saldo e comprometido ficam indefinidos', () => {
    const a = calcularAgregados(relatorio);
    assert.equal(a.saldo, undefined);
    assert.equal(a.fracaoComprometida, undefined);
  });

  test('com ganhos, calcula saldo e fração comprometida', () => {
    const a = calcularAgregados({
      ...relatorio,
      ganhos: [{ descricao: 'Salário', valor: 1000 }],
    });
    assert.equal(a.saldo, 700);
    assert.ok(Math.abs(a.fracaoComprometida - 0.3) < 1e-9);
  });

  test('separa as parcelas e soma o total comprometido', () => {
    const a = calcularAgregados({
      ...relatorio,
      transacoes: [
        ...relatorio.transacoes,
        {
          id: '4',
          descricao: 'P',
          valor: 50,
          categoria: 'Compras/Varejo',
          origem: 'fatura',
          parcelamento: { parcelaAtual: 2, parcelaTotal: 6 },
        },
      ],
    });
    assert.equal(a.parcelas.length, 1);
    assert.equal(a.totalParcelas, 50);
  });
});

describe('ordenarTransacoes', () => {
  const trans = [
    {
      id: '1',
      descricao: 'A',
      valor: 10,
      data: '2026-07-01',
      categoria: 'Outros',
      origem: 'fatura',
    },
    {
      id: '2',
      descricao: 'B',
      valor: 30,
      data: '2026-07-15',
      categoria: 'Outros',
      origem: 'fatura',
    },
    {
      id: '3',
      descricao: 'C',
      valor: 20,
      categoria: 'Outros',
      origem: 'fatura',
    },
  ];

  test('por valor, do maior para o menor', () => {
    assert.deepEqual(
      ordenarTransacoes(trans, 'valor').map((t) => t.id),
      ['2', '3', '1']
    );
  });

  test('por data, mais recente primeiro; sem data vai para o fim', () => {
    assert.deepEqual(
      ordenarTransacoes(trans, 'data').map((t) => t.id),
      ['2', '1', '3']
    );
  });

  test('não muta a lista original', () => {
    const copia = [...trans];
    ordenarTransacoes(trans, 'valor');
    assert.deepEqual(trans, copia);
  });
});

describe('banco de origem', () => {
  test('cada gasto e estorno carrega o banco da fatura', () => {
    const ex = { ...extracao([t('IFOOD', 10)]), banco: 'Nubank', creditos: [t('LOJA X', 5)] };
    const r = montarRelatorio(ex, new Map());
    assert.deepEqual(r.transacoes.map((x) => x.banco), ['Nubank', 'Nubank']);
  });

  test('porBanco soma por banco, ordena do maior e agrupa gastos sem banco', () => {
    const base = { categoria: 'Outros', origem: 'fatura' };
    const transacoes = [
      { id: '1', descricao: 'A', valor: 100, banco: 'Nubank', ...base },
      { id: '2', descricao: 'B', valor: 300, banco: 'C6 Bank', ...base },
      { id: '3', descricao: 'C', valor: 50, banco: 'Nubank', ...base },
      { id: '4', descricao: 'D', valor: 50, ...base, origem: 'manual' },
    ];
    const ag = calcularAgregados({ totalGasto: 500, transacoes, ganhos: [] });
    assert.deepEqual(ag.porBanco.map((b) => [b.banco, b.total, b.quantidade]), [
      ['C6 Bank', 300, 1],
      ['Nubank', 150, 2],
      ['Manuais e fixas', 50, 1],
    ]);
    assert.equal(ag.porBanco[0].fracao, 0.6);
  });

  test('fatura guardada antes de registrarmos o banco vira "Banco não informado"', () => {
    const transacoes = [
      { id: '1', descricao: 'A', valor: 80, categoria: 'Outros', origem: 'fatura' },
      { id: '2', descricao: 'B', valor: 20, categoria: 'Outros', origem: 'manual' },
    ];
    const ag = calcularAgregados({ totalGasto: 100, transacoes, ganhos: [] });
    assert.deepEqual(ag.porBanco.map((b) => b.banco), ['Banco não informado', 'Manuais e fixas']);
  });
});
