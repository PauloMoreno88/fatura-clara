import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  recategorizar,
  adicionarGasto,
  removerTransacao,
  restaurarTransacao,
  definirRenda,
} from '../src/lib/editarRelatorio.ts';

function relatorioBase() {
  return {
    competencia: '2026-07',
    totalGasto: 100,
    ganhos: [],
    transacoes: [
      {
        id: 'a',
        descricao: 'IFOOD',
        valor: 40,
        categoria: 'Alimentação',
        origem: 'fatura',
      },
      {
        id: 'b',
        descricao: 'UBER',
        valor: 60,
        categoria: 'Transporte',
        origem: 'fatura',
      },
    ],
  };
}

describe('recategorizar', () => {
  test('troca a categoria da transação certa', () => {
    const r = recategorizar(relatorioBase(), 'a', 'Lazer');
    assert.equal(r.transacoes.find((t) => t.id === 'a').categoria, 'Lazer');
    assert.equal(r.transacoes.find((t) => t.id === 'b').categoria, 'Transporte');
  });

  test('não muda o total', () => {
    const r = recategorizar(relatorioBase(), 'a', 'Lazer');
    assert.equal(r.totalGasto, 100);
  });

  test('não muta o original', () => {
    const base = relatorioBase();
    recategorizar(base, 'a', 'Lazer');
    assert.equal(base.transacoes[0].categoria, 'Alimentação');
  });
});

describe('adicionarGasto', () => {
  test('anexa a transação e soma no total', () => {
    const r = adicionarGasto(relatorioBase(), {
      descricao: 'Feira',
      valor: 25,
      categoria: 'Mercado',
    });
    assert.equal(r.transacoes.length, 3);
    assert.equal(r.totalGasto, 125);
    assert.equal(r.transacoes[2].origem, 'manual');
    assert.equal(r.transacoes[2].categoria, 'Mercado');
  });

  test('gera um id para o gasto manual', () => {
    const r = adicionarGasto(relatorioBase(), {
      descricao: 'X',
      valor: 1,
      categoria: 'Outros',
    });
    assert.ok(r.transacoes[2].id);
  });
});

describe('removerTransacao', () => {
  test('tira a transação e refaz o total', () => {
    const r = removerTransacao(relatorioBase(), 'b');
    assert.equal(r.transacoes.length, 1);
    assert.equal(r.totalGasto, 40);
  });
});

describe('definirRenda', () => {
  test('define a renda como um único ganho', () => {
    const r = definirRenda(relatorioBase(), 3000);
    assert.deepEqual(r.ganhos, [{ descricao: 'Renda do mês', valor: 3000 }]);
  });

  test('valor nulo ou zero limpa a renda', () => {
    assert.deepEqual(definirRenda(relatorioBase(), null).ganhos, []);
    assert.deepEqual(definirRenda(relatorioBase(), 0).ganhos, []);
  });

  test('não mexe nas transações nem no total', () => {
    const r = definirRenda(relatorioBase(), 3000);
    assert.equal(r.totalGasto, 100);
    assert.equal(r.transacoes.length, 2);
  });
});

describe('apagar e desfazer', () => {
  const base = {
    totalGasto: 60,
    ganhos: [],
    transacoes: [
      { id: 'a', descricao: 'A', valor: 10, categoria: 'Outros', origem: 'fatura' },
      { id: 'b', descricao: 'B', valor: 20, categoria: 'Outros', origem: 'fatura' },
      { id: 'c', descricao: 'C', valor: 30, categoria: 'Outros', origem: 'fatura' },
    ],
  };

  test('apagar um gasto da fatura tira do total', () => {
    const r = removerTransacao(base, 'b');
    assert.deepEqual(r.transacoes.map((t) => t.id), ['a', 'c']);
    assert.equal(r.totalGasto, 40);
  });

  test('desfazer devolve o gasto ao mesmo lugar e o total volta', () => {
    const r = restaurarTransacao(removerTransacao(base, 'b'), base.transacoes[1], 1);
    assert.deepEqual(r.transacoes.map((t) => t.id), ['a', 'b', 'c']);
    assert.equal(r.totalGasto, 60);
  });

  test('desfazer duas vezes não duplica', () => {
    const r = restaurarTransacao(base, base.transacoes[1], 1);
    assert.equal(r.transacoes.length, 3);
  });
});
