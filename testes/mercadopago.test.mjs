import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { parserMercadoPagoPdf } from '../src/lib/bancos/mercadopago.ts';

/**
 * Regressão com linhas SINTÉTICAS (sem dado pessoal) que reproduzem as duas formas da fatura do
 * Mercado Pago: com saldo a pagar e já paga. A segunda não era reconhecida: o parser só procurava o
 * nome do banco nas 30 primeiras linhas, e nessa forma o nome só aparece nos textos legais.
 */
const linhas = (textos) => textos.map((texto) => ({ pagina: 1, texto }));

const faturaComSaldo = linhas([
  'Fulano de Tal',
  'Emitida em: 06/09/2026',
  'Essa é sua fatura de setembro',
  'Total a pagar Vence em Limite total Saque total',
  '10/09/2026 R$ 11.800,00 R$ 50,00',
  'R$ 272,23',
  'Pague sua fatura pelo app Mercado Pago',
  'Vencimento: 10/09/2026',
  'Detalhes de consumo',
  'Data Movimentações Valor em R$',
  '05/09 LOJA UM*TESTE Parcela 12 de 21 R$ 185,06',
  '30/08 LOJA DOIS*TESTE R$ 87,17',
  'Total R$ 272,23',
]);

const faturaJaPaga = linhas([
  'Fulano de Tal',
  'Emitida em: 06/10/2026',
  'Essa é sua fatura de outubro',
  'Total a pagar Vence em Limite total Saque total',
  '13/10/2026 R$ 11.800,00 R$ 50,00',
  'R$ 0,00',
  'Você não tem gastos pendentes de pagamento.',
  'Informações complementares',
  'Resumo da fatura',
  'Consumos de 06/09 a 05/10 R$ 1.399,53 Juros do mês anterior R$ 0,00',
  'Total R$ 0,00',
  'Fulano de Tal',
  'Vencimento: 13/10/2026',
  'Detalhes de consumo',
  'Movimentações na fatura',
  'Data Movimentações Valor em R$',
  '09/09 Pagamento da fatura de setembro/2026 R$ 272,23',
  '05/10 Pagamento da fatura de outubro/2026 R$ 1.399,53',
  'Cartão Visa [[removido]]',
  'Data Movimentações Valor em R$',
  '17/09 LOJA UM*TESTE R$ 1.150,61',
  '24/09 LOJA UM*TESTE R$ 45,90',
  '05/09 LOJA DOIS*TESTE Parcela 13 de 21 R$ 185,06',
  '25/06 LOJA TRES*TESTE Parcela 4 de 12 R$ 17,96',
  'Total R$ 1.399,53',
  // Muito depois das 30 primeiras linhas, só nos textos legais:
  ...Array.from({ length: 30 }, (_, i) => `Texto de rodapé número ${i}`),
  'O Mercado Pago declara, nos termos da Lei 12.007/09, que os débitos foram quitados.',
]);

describe('Mercado Pago PDF: reconhecimento', () => {
  test('fatura com saldo a pagar é reconhecida', () => {
    const r = parserMercadoPagoPdf.tentarExtrair(faturaComSaldo);
    assert.ok(r, 'deveria reconhecer');
    assert.equal(r.banco, 'Mercado Pago');
    assert.equal(r.transacoes.length, 2);
  });

  test('fatura já paga (sem o nome nas 30 primeiras linhas) também é reconhecida', () => {
    const r = parserMercadoPagoPdf.tentarExtrair(faturaJaPaga);
    assert.ok(r, 'a fatura de outubro não era reconhecida');
    assert.equal(r.banco, 'Mercado Pago');
  });

  test('não confunde um documento qualquer que só cita o Mercado Pago', () => {
    const outro = linhas([
      'Extrato de outro banco',
      ...Array.from({ length: 40 }, (_, i) => `linha ${i}`),
      '12/09 MERCADO PAGO*LOJA R$ 50,00',
      'O Mercado Pago aparece só aqui.',
    ]);
    assert.equal(parserMercadoPagoPdf.tentarExtrair(outro), null);
  });

  test('texto com o nome mas sem a estrutura da fatura não é aceito', () => {
    const semEstrutura = linhas([...Array.from({ length: 35 }, (_, i) => `linha ${i}`), 'Mercado Pago', 'Detalhes de consumo']);
    assert.equal(parserMercadoPagoPdf.tentarExtrair(semEstrutura), null);
  });
});

describe('Mercado Pago PDF: conteúdo da fatura já paga', () => {
  const r = parserMercadoPagoPdf.tentarExtrair(faturaJaPaga);

  test('os 4 gastos somam o total da fatura', () => {
    assert.equal(r.transacoes.length, 4);
    const soma = r.transacoes.reduce((s, t) => s + t.valor, 0);
    assert.equal(Math.round(soma * 100), 139953);
  });

  test('pagamentos de fatura vão para créditos, não para gastos', () => {
    assert.equal(r.creditos.length, 2);
    assert.ok(r.creditos.every((c) => /pagamento/i.test(c.descricao)));
  });

  test('parcelas são lidas e removidas do nome', () => {
    const p = r.transacoes.find((t) => t.parcelamento?.parcelaTotal === 21);
    assert.deepEqual(p.parcelamento, { parcelaAtual: 13, parcelaTotal: 21 });
    assert.equal(p.descricao, 'LOJA DOIS*TESTE');
  });

  test('mês de referência vem do vencimento', () => {
    assert.equal(r.competencia, '2026-10');
    assert.equal(parserMercadoPagoPdf.tentarExtrair(faturaComSaldo).competencia, '2026-09');
  });
});
