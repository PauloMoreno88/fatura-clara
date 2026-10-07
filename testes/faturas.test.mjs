import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  COLUNAS_TRANSACAO,
  LIMITE_DE_PARAMETROS_D1,
  LINHAS_POR_INSERT,
  faturaEntradaSchema,
  mesValido,
  paraCentavos,
  somarGanhos,
  totalEmCentavos,
  valoresDaTransacao,
} from '../functions/_faturas.ts';

const transacao = (extra = {}) => ({
  descricao: 'IFOOD',
  valor: 45.9,
  categoria: 'Alimentação',
  origem: 'fatura',
  ...extra,
});

describe('faturaEntradaSchema', () => {
  test('aceita uma fatura válida e preenche ganhos vazios', () => {
    const r = faturaEntradaSchema.safeParse({
      competencia: '2026-09',
      transacoes: [transacao()],
    });
    assert.equal(r.success, true);
    assert.deepEqual(r.data.ganhos, []);
  });

  test('rejeita competência fora do formato AAAA-MM', () => {
    for (const competencia of ['2026-13', '2026-9', 'setembro', '', '2026-00']) {
      const r = faturaEntradaSchema.safeParse({ competencia, transacoes: [transacao()] });
      assert.equal(r.success, false, competencia);
    }
  });

  test('rejeita categoria fora das 12 fixas', () => {
    const r = faturaEntradaSchema.safeParse({
      competencia: '2026-09',
      transacoes: [transacao({ categoria: 'Inventada' })],
    });
    assert.equal(r.success, false);
  });

  test('rejeita valores não finitos e absurdos', () => {
    for (const valor of [Number.NaN, Infinity, 1e12]) {
      const r = faturaEntradaSchema.safeParse({
        competencia: '2026-09',
        transacoes: [transacao({ valor })],
      });
      assert.equal(r.success, false, String(valor));
    }
  });

  test('rejeita lista vazia e lista acima do limite', () => {
    assert.equal(
      faturaEntradaSchema.safeParse({ competencia: '2026-09', transacoes: [] }).success,
      false
    );
    const muitas = Array.from({ length: 1001 }, () => transacao());
    assert.equal(
      faturaEntradaSchema.safeParse({ competencia: '2026-09', transacoes: muitas }).success,
      false
    );
  });

  test('aceita o banco de origem (opcional) e rejeita nome vazio ou enorme', () => {
    const base = { competencia: '2026-07' };
    assert.equal(faturaEntradaSchema.safeParse({ ...base, transacoes: [transacao({ banco: 'Nubank' })] }).success, true);
    assert.equal(faturaEntradaSchema.safeParse({ ...base, transacoes: [transacao()] }).success, true);
    assert.equal(faturaEntradaSchema.safeParse({ ...base, transacoes: [transacao({ banco: '' })] }).success, false);
    assert.equal(faturaEntradaSchema.safeParse({ ...base, transacoes: [transacao({ banco: 'x'.repeat(41) })] }).success, false);
  });

  test('aceita estorno com valor negativo', () => {
    const r = faturaEntradaSchema.safeParse({
      competencia: '2026-09',
      transacoes: [transacao({ valor: -20, origem: 'estorno' })],
    });
    assert.equal(r.success, true);
  });
});

describe('centavos', () => {
  test('converte sem erro de ponto flutuante', () => {
    assert.equal(paraCentavos(0.1 + 0.2), 30);
    assert.equal(paraCentavos(45.9), 4590);
    assert.equal(paraCentavos(-12.34), -1234);
  });

  test('total soma em centavos, incluindo estornos', () => {
    const total = totalEmCentavos([transacao({ valor: 10.1 }), transacao({ valor: 20.2 }), transacao({ valor: -5 })]);
    assert.equal(total, 2530);
  });
});

describe('mesValido', () => {
  test('só aceita AAAA-MM', () => {
    assert.equal(mesValido('2026-09'), true);
    assert.equal(mesValido('2026-9'), false);
    assert.equal(mesValido('../etc'), false);
  });
});

describe('INSERT de transações em lotes (limite do D1)', () => {
  // Regressão: com a coluna "pago" eram 8 linhas × 13 colunas = 104 parâmetros, e o D1
  // de produção recusava o salvamento com 500 (o D1 local não acusa).
  test('um lote cheio não passa de 100 parâmetros', () => {
    assert.ok(LINHAS_POR_INSERT * COLUNAS_TRANSACAO.length <= LIMITE_DE_PARAMETROS_D1);
    assert.ok(LINHAS_POR_INSERT >= 1);
  });

  test('cada transação gera exatamente um valor por coluna', () => {
    const valores = valoresDaTransacao(
      {
        descricao: 'Aluguel',
        valor: 1000,
        categoria: 'Casa/Moradia',
        origem: 'manual',
        pago: true,
        parcelamento: { parcelaAtual: 1, parcelaTotal: 2 },
      },
      { id: 'i', faturaId: 'f', usuarioId: 'u' }
    );
    assert.equal(valores.length, COLUNAS_TRANSACAO.length);
    assert.equal(valores[COLUNAS_TRANSACAO.indexOf('pago')], 1);
    assert.equal(valores[COLUNAS_TRANSACAO.indexOf('valorCentavos')], 100000);
  });
});

describe('soma dos ganhos no resumo do histórico', () => {
  test('soma os valores da lista guardada', () => {
    assert.equal(somarGanhos('[{"descricao":"Renda do mês","valor":5000},{"descricao":"Freela","valor":800.5}]'), 5800.5);
  });

  test('coluna vazia, corrompida ou com lixo soma zero ou ignora o item', () => {
    assert.equal(somarGanhos('[]'), 0);
    assert.equal(somarGanhos('{nao é json'), 0);
    assert.equal(somarGanhos('{"valor":10}'), 0);
    assert.equal(somarGanhos('[{"valor":"10"},null,{"valor":20}]'), 20);
  });
});
