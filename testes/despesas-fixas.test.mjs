import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  aplicaNoMes,
  comoTransacoes,
  fixasDoMes,
  fixasPorCategoria,
  mesSeguinte,
  resumirMes,
  somarFixasAosMeses,
  totalDasFixas,
} from '../src/lib/despesasFixas.ts';
import {
  despesaFixaAtualizacaoSchema,
  despesaFixaEntradaSchema,
  idValido,
} from '../functions/_despesasFixas.ts';

const aluguel = {
  id: 'a1',
  descricao: 'Aluguel',
  valor: 1500,
  categoria: 'Casa/Moradia',
  inicioMes: '2026-03',
  fimMes: null,
};
const academia = { ...aluguel, id: 'a2', descricao: 'Academia', valor: 120, categoria: 'Saúde', inicioMes: '2026-05', fimMes: '2026-08' };

describe('aplicaNoMes', () => {
  test('vale do mês de início em diante quando não tem fim', () => {
    assert.equal(aplicaNoMes(aluguel, '2026-02'), false);
    assert.equal(aplicaNoMes(aluguel, '2026-03'), true);
    assert.equal(aplicaNoMes(aluguel, '2030-12'), true);
  });

  test('os dois extremos são inclusivos', () => {
    assert.equal(aplicaNoMes(academia, '2026-04'), false);
    assert.equal(aplicaNoMes(academia, '2026-05'), true);
    assert.equal(aplicaNoMes(academia, '2026-08'), true);
    assert.equal(aplicaNoMes(academia, '2026-09'), false);
  });

  test('funciona na virada de ano', () => {
    const r = { inicioMes: '2025-11', fimMes: '2026-02' };
    assert.equal(aplicaNoMes(r, '2025-12'), true);
    assert.equal(aplicaNoMes(r, '2026-01'), true);
    assert.equal(aplicaNoMes(r, '2026-03'), false);
  });
});

describe('fixas no mês', () => {
  test('filtra, soma e agrupa por categoria', () => {
    assert.deepEqual(fixasDoMes([aluguel, academia], '2026-06').map((r) => r.id), ['a1', 'a2']);
    assert.deepEqual(fixasDoMes([aluguel, academia], '2026-10').map((r) => r.id), ['a1']);
    assert.equal(totalDasFixas([aluguel, academia]), 1620);
    assert.deepEqual(fixasPorCategoria([aluguel, academia], '2026-06'), { 'Casa/Moradia': 1500, Saúde: 120 });
  });

  test('duas regras da mesma categoria somam', () => {
    const internet = { ...aluguel, id: 'a3', descricao: 'Internet', valor: 100 };
    assert.deepEqual(fixasPorCategoria([aluguel, internet], '2026-06'), { 'Casa/Moradia': 1600 });
  });

  test('viram transações marcadas como fixa, com id distinguível', () => {
    const [t] = comoTransacoes([aluguel], '2026-06');
    assert.equal(t.origem, 'fixa');
    assert.equal(t.id, 'fixa-a1');
    assert.equal(t.valor, 1500);
    assert.equal(comoTransacoes([aluguel], '2026-01').length, 0);
  });
});

describe('mesSeguinte', () => {
  test('avança o mês e vira o ano', () => {
    assert.equal(mesSeguinte('2026-07'), '2026-08');
    assert.equal(mesSeguinte('2026-12'), '2027-01');
  });
});

describe('despesaFixaEntradaSchema', () => {
  const base = { descricao: 'Aluguel', valor: 1500, categoria: 'Casa/Moradia', inicioMes: '2026-09' };

  test('aceita e assume fim nulo', () => {
    const r = despesaFixaEntradaSchema.safeParse(base);
    assert.equal(r.success, true);
    assert.equal(r.data.fimMes, null);
  });

  test('rejeita valor zero, negativo e não finito', () => {
    for (const valor of [0, -10, Number.NaN, Infinity]) {
      assert.equal(despesaFixaEntradaSchema.safeParse({ ...base, valor }).success, false, String(valor));
    }
  });

  test('rejeita fim antes do início e meses inválidos', () => {
    assert.equal(despesaFixaEntradaSchema.safeParse({ ...base, fimMes: '2026-08' }).success, false);
    assert.equal(despesaFixaEntradaSchema.safeParse({ ...base, inicioMes: '2026-13' }).success, false);
    assert.equal(despesaFixaEntradaSchema.safeParse({ ...base, fimMes: '2026-09' }).success, true);
  });

  test('rejeita categoria fora das 12 e descrição vazia', () => {
    assert.equal(despesaFixaEntradaSchema.safeParse({ ...base, categoria: 'X' }).success, false);
    assert.equal(despesaFixaEntradaSchema.safeParse({ ...base, descricao: '   ' }).success, false);
  });
});

describe('atualização e id', () => {
  test('PATCH aceita só fimMes (mês ou nulo)', () => {
    assert.equal(despesaFixaAtualizacaoSchema.safeParse({ fimMes: '2026-12' }).success, true);
    assert.equal(despesaFixaAtualizacaoSchema.safeParse({ fimMes: null }).success, true);
    assert.equal(despesaFixaAtualizacaoSchema.safeParse({ fimMes: 'dez' }).success, false);
  });

  test('id precisa ser UUID', () => {
    assert.equal(idValido('3f2b1c4e-5a6d-4e7f-8a9b-0c1d2e3f4a5b'), true);
    assert.equal(idValido('../x'), false);
    assert.equal(idValido(undefined), false);
  });
});

describe('somarFixasAosMeses', () => {
  const meses = [
    { competencia: '2026-04', total: 1000, porCategoria: { Mercado: 1000 } },
    { competencia: '2026-09', total: 800, porCategoria: { Mercado: 500, 'Casa/Moradia': 300 } },
  ];

  test('soma só nos meses em que a regra vale', () => {
    const r = somarFixasAosMeses(meses, [aluguel]);
    assert.equal(r[0].total, 2500);
    assert.deepEqual(r[0].porCategoria, { Mercado: 1000, 'Casa/Moradia': 1500 });
    assert.equal(r[1].total, 2300);
    assert.equal(r[1].porCategoria['Casa/Moradia'], 1800);
  });

  test('regra que ainda não começou não altera o mês', () => {
    const futura = { ...aluguel, inicioMes: '2027-01' };
    const r = somarFixasAosMeses(meses, [futura]);
    assert.deepEqual(r, meses);
  });

  test('não muta a entrada e não cria meses novos', () => {
    const copia = structuredClone(meses);
    const r = somarFixasAosMeses(meses, [aluguel, academia]);
    assert.deepEqual(meses, copia);
    assert.equal(r.length, 2);
  });
});

describe('resumo do mês no histórico', () => {
  const regras = [
    { id: 'r1', descricao: 'Aluguel', valor: 1500, categoria: 'Casa/Moradia', inicioMes: '2026-01', fimMes: null },
    { id: 'r2', descricao: 'Academia', valor: 100, categoria: 'Saúde', inicioMes: '2026-01', fimMes: '2026-07' },
  ];

  test('o total do mês soma os gastos salvos e as fixas que valem no mês', () => {
    const r = resumirMes({ competencia: '2026-08', total: 1193.93, ganhos: 5000 }, regras);
    assert.equal(r.gastosDasFaturas, 1193.93);
    assert.equal(r.despesasFixas, 1500);
    assert.equal(r.despesasTotais.toFixed(2), '2693.93');
    assert.equal(r.saldo.toFixed(2), '2306.07');
  });

  test('saldo negativo quando as despesas passam dos ganhos', () => {
    const r = resumirMes({ competencia: '2026-07', total: 4000, ganhos: 5000 }, regras);
    assert.equal(r.despesasFixas, 1600);
    assert.equal(r.saldo, -600);
  });

  test('sem ganhos informados não há saldo', () => {
    const r = resumirMes({ competencia: '2026-08', total: 100, ganhos: 0 }, []);
    assert.equal(r.saldo, undefined);
    assert.equal(r.despesasTotais, 100);
  });
});
