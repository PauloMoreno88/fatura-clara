import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { analisarFatura } from '../src/lib/analisarFatura.ts';

/**
 * Teste ponta a ponta do que roda no navegador: abrir o PDF, remontar as
 * linhas, remover PII e estruturar as transações.
 *
 * Usa um PDF sintético (ver `fixtures/gerar-fatura-sintetica.mjs`) com layout
 * de três colunas — data, descrição e valor em posições separadas. É esse
 * formato que exercita a remontagem de linhas do pdf.js, que é a parte frágil.
 */
describe('analisarFatura', () => {
  let analise;

  before(async () => {
    const bytes = readFileSync(
      new URL('./fixtures/fatura-sintetica.pdf', import.meta.url)
    );
    const arquivo = new File([bytes], 'fatura.pdf', { type: 'application/pdf' });
    analise = await analisarFatura(arquivo);
  });

  test('remonta as três colunas numa linha só', () => {
    const linha = analise.linhasBrutas.find((l) => l.texto.includes('IFOOD'));
    assert.equal(linha.texto, '14 JUN IFOOD *IFOOD R$ 45,90');
  });

  test('reconhece o emissor e a competência', () => {
    assert.equal(analise.extracao.pareceFatura, true);
    assert.equal(analise.extracao.competencia, '2026-07');
  });

  test('extrai todos os gastos e nenhum a mais', () => {
    assert.equal(analise.extracao.transacoes.length, 7);

    const total = analise.extracao.transacoes.reduce((soma, t) => soma + t.valor, 0);
    assert.equal(Number(total.toFixed(2)), 933.05);
  });

  test('separa o pagamento recebido dos gastos', () => {
    assert.equal(analise.extracao.creditos.length, 1);
    assert.equal(analise.extracao.creditos[0].descricao, 'Pagamento recebido');
  });

  test('não sobra linha sem interpretação', () => {
    assert.deepEqual(analise.extracao.linhasIgnoradas, []);
  });

  test('detecta as duas formas de parcelamento', () => {
    const parcelados = analise.extracao.transacoes.filter((t) => t.parcelamento);
    assert.equal(parcelados.length, 2);

    const magazine = parcelados.find((t) => t.descricao.includes('MAGAZINE'));
    assert.deepEqual(magazine.parcelamento, { parcelaAtual: 3, parcelaTotal: 10 });

    const netshoes = parcelados.find((t) => t.descricao.includes('NETSHOES'));
    assert.deepEqual(netshoes.parcelamento, { parcelaAtual: 2, parcelaTotal: 6 });
  });

  test('remove PII antes de qualquer envio', () => {
    assert.deepEqual(analise.piiRemovida, { titular: 1, cpf: 1, cartao: 1 });

    const tudo = analise.linhasLimpas.map((l) => l.texto).join('\n');
    assert.equal(tudo.includes('FULANO'), false);
    assert.equal(tudo.includes('123.456.789-00'), false);
    assert.equal(tudo.includes('1234 5678 9012 3456'), false);
  });

  test('recusa arquivo que não é PDF', async () => {
    const naoPdf = new File(['isto nao e um pdf'], 'x.pdf', { type: 'application/pdf' });
    await assert.rejects(() => analisarFatura(naoPdf), { motivo: 'arquivo-invalido' });
  });
});
