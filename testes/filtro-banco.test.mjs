import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { calcularAgregados, filtrarPorBanco, grupoDoBanco } from '../src/lib/agregados.ts';
import { BANCO_AVULSO, BANCO_NAO_INFORMADO } from '../src/lib/cores.ts';

const relatorio = {
  competencia: '2026-08',
  totalGasto: 1360,
  ganhos: [{ descricao: 'Renda do mês', valor: 5000 }],
  transacoes: [
    { id: 'n1', descricao: 'IFOOD', valor: 100, categoria: 'Alimentação', origem: 'fatura', banco: 'Nubank' },
    { id: 'n2', descricao: 'UBER', valor: 60, categoria: 'Transporte', origem: 'fatura', banco: 'Nubank' },
    { id: 'c1', descricao: 'FARMACIA', valor: 50, categoria: 'Saúde', origem: 'fatura', banco: 'C6 Bank' },
    { id: 'm1', descricao: 'Diarista', valor: 150, categoria: 'Serviços', origem: 'manual' },
    { id: 'fixa-1', descricao: 'Aluguel', valor: 1000, categoria: 'Casa/Moradia', origem: 'fixa' },
  ],
};

describe('filtro por banco', () => {
  test('manuais e fixas caem no mesmo item do gráfico', () => {
    assert.equal(grupoDoBanco(relatorio.transacoes[0]), 'Nubank');
    assert.equal(grupoDoBanco(relatorio.transacoes[3]), BANCO_AVULSO);
    assert.equal(grupoDoBanco(relatorio.transacoes[4]), BANCO_AVULSO);
    assert.equal(
      grupoDoBanco({ id: 'x', descricao: 'X', valor: 1, categoria: 'Outros', origem: 'fatura' }),
      BANCO_NAO_INFORMADO
    );
  });

  test('filtrar por um banco deixa só os gastos dele e refaz o total', () => {
    const r = filtrarPorBanco(relatorio, 'Nubank');
    assert.deepEqual(r.transacoes.map((t) => t.id), ['n1', 'n2']);
    assert.equal(r.totalGasto, 160);
  });

  test('filtrar por "Manuais e fixas" deixa os gastos manuais e as despesas fixas', () => {
    const r = filtrarPorBanco(relatorio, BANCO_AVULSO);
    assert.deepEqual(r.transacoes.map((t) => t.id), ['m1', 'fixa-1']);
    assert.equal(r.totalGasto, 1150);
  });

  test('os gráficos do relatório filtrado só mostram o banco escolhido', () => {
    const a = calcularAgregados(filtrarPorBanco(relatorio, 'Nubank'));
    assert.deepEqual(a.porCategoria.map((c) => c.categoria), ['Alimentação', 'Transporte']);
    assert.deepEqual(a.porBanco.map((b) => b.banco), ['Nubank']);
    assert.equal(a.maiorCategoria.categoria, 'Alimentação');
  });

  test('sem filtro devolve o mesmo relatório', () => {
    assert.equal(filtrarPorBanco(relatorio, null), relatorio);
  });
});
