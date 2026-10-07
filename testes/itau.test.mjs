import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { parserItauPdf } from '../src/lib/bancos/itau.ts';

/**
 * Regressão com linhas SINTÉTICAS (sem dado pessoal) no formato em duas colunas
 * da fatura do Itaú. Cada linha visual junta um fragmento da esquerda (x ≈ 150)
 * com um da direita (x ≈ 370), como o pdf.js entrega.
 */
const ESQUERDA = 150;
const DIREITA = 370;

function linha(...colunas) {
  const fragmentos = colunas.flatMap(([x, ...textos]) =>
    textos.map((texto, i) => ({ x: x + i * 30, texto }))
  );
  return { pagina: 2, texto: fragmentos.map((f) => f.texto).join(' '), fragmentos };
}

const cabecalho = [
  { pagina: 1, texto: 'Banco Itaú S.A. 341-7' },
  { pagina: 1, texto: 'Vencimento: 06/09/2026' },
];

const fatura = [
  ...cabecalho,
  linha(
    [ESQUERDA, 'Lançamentos: compras e saques'],
    [DIREITA, 'Lançamentos: compras e saques']
  ),
  linha(
    [ESQUERDA, 'FULANO (final 1234)'],
    [DIREITA, '28/08', 'LOJA DA DIREITA', '41,99']
  ),
  linha(
    [ESQUERDA, '16/11', 'PETLOVE*Clube F85F10/12', '4,99'],
    [DIREITA, '29/08', 'OUTRA LOJA', '44,91']
  ),
  linha(
    [ESQUERDA, '10/08', 'AMAZON BR', '70,13'],
    [DIREITA, 'Lançamentos no cartão (final 1234)', '1.137,43']
  ),
  linha(
    [ESQUERDA, '21/08', 'LOJA X', '66,88'],
    [DIREITA, 'Compras parceladas - próximas faturas']
  ),
  linha(
    [ESQUERDA, '25/08', 'LOJA Y', '45,95'],
    [DIREITA, '30/09', 'ANUIDADE DIFERENCI01/12', '56,50']
  ),
  linha([ESQUERDA, '26/08', 'LOJA Z', '22,25'], [DIREITA, 'Próxima fatura', '61,49']),
  linha([DIREITA, 'Total para próximas faturas', '61,49']),
];

describe('Itaú PDF em duas colunas', () => {
  const resultado = parserItauPdf.tentarExtrair(fatura);
  const descricoes = resultado.transacoes.map((t) => t.descricao);

  test('lê os lançamentos das duas colunas, mesmo ao lado de subtotais', () => {
    assert.deepEqual(descricoes.sort(), [
      'AMAZON BR',
      'LOJA DA DIREITA',
      'LOJA X',
      'LOJA Y',
      'LOJA Z',
      'OUTRA LOJA',
      'PETLOVE*Clube F85F10/12',
    ]);
  });

  test('não conta a anuidade de "próximas faturas" no mês atual', () => {
    assert.ok(!descricoes.some((d) => d.startsWith('ANUIDADE')));
  });

  test('sem fragmentos (linhas só com texto), continua lendo linha a linha', () => {
    const semFragmentos = fatura.map(({ pagina, texto }) => ({ pagina, texto }));
    const { transacoes } = parserItauPdf.tentarExtrair(semFragmentos);
    assert.ok(transacoes.length > 0);
  });
});
