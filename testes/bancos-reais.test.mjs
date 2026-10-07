/**
 * Testa os parsers com as faturas reais de faturasPadrao/.
 * Foco em: reconhecimento do banco, contagem de transações e ausência de erros.
 */
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

import { analisarFatura } from '../src/lib/analisarFatura.ts';

const __dir = dirname(fileURLToPath(import.meta.url));
const faturas = (nome) => resolve(__dir, '../faturasPadrao', nome);

function lerArquivo(nome, tipo) {
  const bytes = readFileSync(faturas(nome));
  return new File([bytes], nome, { type: tipo });
}

// ─── Nubank CSV ────────────────────────────────────────────────────────────────
describe('Nubank CSV', () => {
  let analise;
  before(async () => {
    analise = await analisarFatura(lerArquivo('nubank.csv', 'text/csv'));
  });

  test('reconhecido como Nubank', () => {
    assert.equal(analise.extracao.pareceFatura, true);
    assert.equal(analise.extracao.banco, 'Nubank');
  });

  test('extrai transações (gastos)', () => {
    assert.ok(analise.extracao.transacoes.length > 0, 'deveria ter gastos');
  });

  test('separa pagamento como crédito', () => {
    const pagamento = analise.extracao.creditos.find((t) =>
      t.descricao.toLowerCase().includes('pagamento')
    );
    assert.ok(pagamento, 'deveria ter um pagamento nos créditos');
  });

  test('detecta parcelamento', () => {
    const parcelado = analise.extracao.transacoes.find((t) => t.parcelamento);
    assert.ok(parcelado, 'deveria ter ao menos uma transação parcelada');
  });

  test('sem linhas ignoradas inesperadas', () => {
    assert.equal(analise.extracao.linhasIgnoradas.length, 0);
  });
});

// ─── C6 Bank CSV ───────────────────────────────────────────────────────────────
describe('C6 Bank CSV', () => {
  let analise;
  before(async () => {
    analise = await analisarFatura(lerArquivo('c6bank.csv', 'text/csv'));
  });

  test('reconhecido como C6 Bank', () => {
    assert.equal(analise.extracao.pareceFatura, true);
    assert.equal(analise.extracao.banco, 'C6 Bank');
  });

  test('extrai transações (gastos)', () => {
    assert.ok(analise.extracao.transacoes.length > 0, 'deveria ter gastos');
  });

  test('separa inclusão de pagamento como crédito', () => {
    const pagamento = analise.extracao.creditos.find((t) =>
      t.descricao.toLowerCase().includes('pagamento')
    );
    assert.ok(pagamento, 'deveria ter inclusão de pagamento nos créditos');
  });

  test('detecta parcelamento (ex.: 09/out → 9 de 10)', () => {
    const parcelado = analise.extracao.transacoes.find((t) => t.parcelamento);
    assert.ok(parcelado, 'deveria ter ao menos uma transação parcelada');
    assert.equal(parcelado.parcelamento.parcelaTotal, 10);
  });

  test('estorno fica nos créditos', () => {
    const estorno = analise.extracao.creditos.find((t) =>
      t.descricao.toLowerCase().includes('estorno')
    );
    assert.ok(estorno, 'deveria ter um estorno nos créditos');
  });
});

// ─── Nubank PDF ────────────────────────────────────────────────────────────────
describe('Nubank PDF', () => {
  let analise;
  before(async () => {
    analise = await analisarFatura(lerArquivo('nubank.pdf', 'application/pdf'));
  });

  test('reconhecido como Nubank', () => {
    assert.equal(analise.extracao.pareceFatura, true);
    assert.equal(analise.extracao.banco, 'Nubank');
  });

  test('extrai transações (gastos)', () => {
    assert.ok(analise.extracao.transacoes.length > 0, 'deveria ter gastos');
  });
});

// ─── C6 Bank PDF ───────────────────────────────────────────────────────────────
describe('C6 Bank PDF', () => {
  let analise;
  before(async () => {
    analise = await analisarFatura(lerArquivo('c6bank.pdf', 'application/pdf'));
  });

  test('reconhecido como C6 Bank', () => {
    assert.equal(analise.extracao.pareceFatura, true);
    assert.equal(analise.extracao.banco, 'C6 Bank');
  });

  test('extrai transações (gastos)', () => {
    assert.ok(analise.extracao.transacoes.length > 0, 'deveria ter gastos');
  });
});

// ─── Itaú PDF ──────────────────────────────────────────────────────────────────
describe('Itaú Pão de Açúcar PDF', () => {
  let analise;
  before(async () => {
    analise = await analisarFatura(lerArquivo('itauPaoDeAcucar.pdf', 'application/pdf'));
  });

  test('reconhecido', () => {
    assert.equal(analise.extracao.pareceFatura, true);
    assert.equal(analise.extracao.banco, 'Itaú Pão de Açúcar');
  });

  test('extrai transações (gastos)', () => {
    assert.ok(analise.extracao.transacoes.length > 0, 'deveria ter gastos');
  });

  // A fatura é em duas colunas: os lançamentos da esquerda não podem se perder
  // por dividir a linha com um subtotal da direita.
  test('a soma dos gastos bate com o total dos lançamentos atuais', () => {
    const soma = analise.extracao.transacoes.reduce((total, t) => total + t.valor, 0);
    assert.equal(soma.toFixed(2), '1193.93');
    assert.equal(analise.extracao.transacoes.length, 20);
  });

  test('não conta as parcelas de "próximas faturas"', () => {
    const descricoes = analise.extracao.transacoes.map((t) => t.descricao);
    assert.ok(descricoes.includes('PETLOVE*Clube F85F10/12'));
    assert.ok(!descricoes.includes('PETLOVE*Clube F85F11/12'));
  });
});

// ─── Mercado Pago PDF ──────────────────────────────────────────────────────────
describe('Mercado Pago PDF', () => {
  let analise;
  before(async () => {
    analise = await analisarFatura(lerArquivo('mercadoPago.pdf', 'application/pdf'));
  });

  test('reconhecido', () => {
    assert.equal(analise.extracao.pareceFatura, true);
    assert.equal(analise.extracao.banco, 'Mercado Pago');
  });

  test('extrai transações (gastos)', () => {
    assert.ok(analise.extracao.transacoes.length > 0, 'deveria ter gastos');
  });
});

// ─── Mercado Pago PDF: fatura já paga ──────────────────────────────────────────
// Esta forma não trazia o nome do banco nas 30 primeiras linhas e não era reconhecida.
// O arquivo é uma fatura real (contém dado pessoal): fica só no computador, em faturasPadrao/
// (ignorada pelo Git). Sem o arquivo, o teste é pulado.
describe('Mercado Pago PDF (fatura já paga)', { skip: !existsSync(faturas('mercado pago.pdf')) }, () => {
  let analise;
  before(async () => {
    analise = await analisarFatura(lerArquivo('mercado pago.pdf', 'application/pdf'));
  });

  test('reconhecido como Mercado Pago', () => {
    assert.equal(analise.extracao.banco, 'Mercado Pago');
  });

  test('extrai os gastos e separa os pagamentos da fatura', () => {
    assert.ok(analise.extracao.transacoes.length > 0, 'deveria ter gastos');
    assert.ok(analise.extracao.creditos.length > 0, 'deveria separar os pagamentos');
  });

  test('detecta o mês de referência pelo vencimento', () => {
    assert.match(analise.extracao.competencia, /^\d{4}-\d{2}$/);
  });
});
