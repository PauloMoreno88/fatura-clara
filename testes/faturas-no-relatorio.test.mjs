import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { excluirBanco, incluirFaturas } from '../src/lib/editarRelatorio.ts';

const gasto = (id, banco, valor, extra = {}) => ({
  id,
  descricao: id,
  valor,
  categoria: 'Outros',
  origem: banco ? 'fatura' : 'manual',
  ...(banco ? { banco } : {}),
  ...extra,
});

function relatorioAberto() {
  return {
    competencia: '2026-08',
    totalGasto: 1160,
    ganhos: [{ descricao: 'Renda do mês', valor: 5000 }],
    bancosPagos: ['Nubank'],
    transacoes: [
      gasto('nu1', 'Nubank', 100, { categoria: 'Lazer' }),
      gasto('nu2', 'Nubank', 60),
      gasto('aluguel', undefined, 1000),
    ],
  };
}

const faturaNova = (banco, ...valores) => ({
  competencia: '2026-08',
  totalGasto: valores.reduce((a, b) => a + b, 0),
  ganhos: [],
  transacoes: valores.map((v, i) => gasto(`${banco}-${i}`, banco, v)),
});

describe('adicionar fatura ao relatório aberto', () => {
  test('banco novo entra sem mexer no que já estava (edições, ganhos, pagos)', () => {
    const r = incluirFaturas(relatorioAberto(), faturaNova('C6 Bank', 40, 10));
    assert.equal(r.ok, true);
    assert.deepEqual(r.adicionados, ['C6 Bank']);
    assert.deepEqual(r.substituidos, []);
    assert.equal(r.relatorio.totalGasto, 1210);
    assert.equal(r.relatorio.transacoes.find((t) => t.id === 'nu1').categoria, 'Lazer');
    assert.deepEqual(r.relatorio.ganhos, [{ descricao: 'Renda do mês', valor: 5000 }]);
    assert.deepEqual(r.relatorio.bancosPagos, ['Nubank']);
  });

  test('fatura de um banco que já está no relatório substitui a antiga (não conta em dobro)', () => {
    const r = incluirFaturas(relatorioAberto(), faturaNova('Nubank', 300));
    assert.deepEqual(r.substituidos, ['Nubank']);
    assert.deepEqual(r.relatorio.transacoes.map((t) => t.id), ['aluguel', 'Nubank-0']);
    assert.equal(r.relatorio.totalGasto, 1300);
  });

  test('relatório sem mês pega o mês da fatura nova', () => {
    const r = incluirFaturas({ ...relatorioAberto(), competencia: undefined }, faturaNova('C6 Bank', 1));
    assert.equal(r.relatorio.competencia, '2026-08');
  });
});

describe('trocar a fatura de um banco', () => {
  test('troca só os gastos daquele banco e mantém os manuais', () => {
    const r = incluirFaturas(relatorioAberto(), faturaNova('Nubank', 70), { trocar: 'Nubank' });
    assert.equal(r.ok, true);
    assert.deepEqual(r.relatorio.transacoes.map((t) => t.id), ['aluguel', 'Nubank-0']);
  });

  test('arquivo de outro banco não troca nada e diz de qual banco é', () => {
    const atual = relatorioAberto();
    const r = incluirFaturas(atual, faturaNova('C6 Bank', 70), { trocar: 'Nubank' });
    assert.deepEqual(r, { ok: false, motivo: 'banco-diferente', bancosDoArquivo: ['C6 Bank'] });
  });
});

describe('excluir um banco', () => {
  test('tira todos os gastos do banco e a marcação de pago', () => {
    const r = excluirBanco(relatorioAberto(), 'Nubank');
    assert.deepEqual(r.transacoes.map((t) => t.id), ['aluguel']);
    assert.equal(r.totalGasto, 1000);
    assert.deepEqual(r.bancosPagos, []);
  });
});
