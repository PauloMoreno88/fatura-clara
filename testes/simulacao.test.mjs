import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { aplicarOcultos, podeOcultar } from '../src/lib/simulacao.ts';
import { calcularAgregados } from '../src/lib/agregados.ts';

const tx = (id, valor, extra = {}) => ({ id, descricao: id, valor, categoria: 'Outros', origem: 'fatura', banco: 'Nubank', ...extra });
const relatorio = (transacoes) => ({
  totalGasto: transacoes.reduce((s, t) => s + t.valor, 0),
  transacoes,
  ganhos: [{ descricao: 'Salário', valor: 1000 }],
});

describe('aplicarOcultos', () => {
  test('sem nada oculto devolve o mesmo relatório', () => {
    const r = relatorio([tx('a', 100)]);
    const s = aplicarOcultos(r, new Set());
    assert.equal(s.simulado, r);
    assert.equal(s.economia, 0);
  });

  test('tira os gastos ocultos do total e soma a economia', () => {
    const r = relatorio([tx('a', 100), tx('b', 50.5), tx('c', 20)]);
    const s = aplicarOcultos(r, new Set(['a', 'c']));
    assert.equal(s.economia, 120);
    assert.equal(s.quantidade, 2);
    assert.equal(s.simulado.totalGasto, 50.5);
    assert.deepEqual(s.simulado.transacoes.map((t) => t.id), ['b']);
    assert.equal(r.transacoes.length, 3, 'não muda o original');
  });

  test('estorno não pode ser ocultado, mesmo que o id esteja no conjunto', () => {
    const r = relatorio([tx('a', 100), tx('e', -30, { origem: 'estorno' })]);
    assert.equal(podeOcultar(r.transacoes[1]), false);
    const s = aplicarOcultos(r, new Set(['e']));
    assert.equal(s.economia, 0);
    assert.equal(s.simulado.totalGasto, 70);
  });

  test('ids que não existem mais são ignorados', () => {
    const s = aplicarOcultos(relatorio([tx('a', 100)]), new Set(['fantasma']));
    assert.equal(s.quantidade, 0);
    assert.equal(s.simulado.totalGasto, 100);
  });

  test('os agregados (gráficos) refletem a economia, inclusive por banco e saldo', () => {
    const r = relatorio([
      tx('a', 300, { categoria: 'Lazer', banco: 'C6 Bank' }),
      tx('b', 100, { categoria: 'Mercado' }),
    ]);
    const antes = calcularAgregados(r);
    const depois = calcularAgregados(aplicarOcultos(r, new Set(['a'])).simulado);
    assert.equal(antes.totalGasto, 400);
    assert.equal(depois.totalGasto, 100);
    assert.deepEqual(depois.porCategoria.map((c) => c.categoria), ['Mercado']);
    assert.deepEqual(depois.porBanco.map((b) => b.banco), ['Nubank']);
    assert.equal(depois.saldo, 900);
  });
});
