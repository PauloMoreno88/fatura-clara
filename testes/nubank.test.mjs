import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { extrairTransacoesNubank, detectarParcelamento } from '../src/lib/nubank.ts';

/** Monta a entrada do parser a partir de textos soltos. */
const linhas = (...textos) => textos.map((texto) => ({ pagina: 1, texto }));

describe('detectarParcelamento', () => {
  test('forma explícita com "de"', () => {
    assert.deepEqual(detectarParcelamento('MAGAZINE - Parcela 3 de 10'), {
      parcelaAtual: 3,
      parcelaTotal: 10,
    });
  });

  test('forma explícita com barra', () => {
    assert.deepEqual(detectarParcelamento('CASAS BAHIA Parcela 2/6'), {
      parcelaAtual: 2,
      parcelaTotal: 6,
    });
  });

  test('forma curta no fim da descrição', () => {
    assert.deepEqual(detectarParcelamento('NETSHOES 3/10'), {
      parcelaAtual: 3,
      parcelaTotal: 10,
    });
  });

  test('forma curta colada no nome (Itaú)', () => {
    assert.deepEqual(detectarParcelamento('PETLOVE*Clube F85F10/12'), {
      parcelaAtual: 10,
      parcelaTotal: 12,
    });
    assert.deepEqual(detectarParcelamento('ANUIDADE DIFERENCI12/12'), {
      parcelaAtual: 12,
      parcelaTotal: 12,
    });
  });

  test('não pega pedaço de um número maior', () => {
    assert.equal(detectarParcelamento('LOJA 123/10'), undefined);
  });

  test('recusa parcela impossível (atual maior que o total)', () => {
    assert.equal(detectarParcelamento('LOJA 11/10'), undefined);
  });

  test('recusa total absurdo', () => {
    assert.equal(detectarParcelamento('LOJA 1/99'), undefined);
  });

  test('descrição sem parcela', () => {
    assert.equal(detectarParcelamento('PADARIA CENTRAL'), undefined);
  });
});

describe('extrairTransacoesNubank', () => {
  test('lê transações que cabem em uma linha só', () => {
    const resultado = extrairTransacoesNubank(
      linhas(
        'Nubank | Nu Pagamentos S.A.',
        'Fatura de julho de 2026',
        '14 JUN IFOOD *IFOOD R$ 45,90',
        '15 JUN MP *MERCADOLIVRE R$ 189,00',
        '16 JUN DROGARIA SAO PAULO R$ 32,50'
      )
    );

    assert.equal(resultado.transacoes.length, 3);
    assert.equal(resultado.pareceFatura, true);
    assert.equal(resultado.competencia, '2026-07');

    assert.equal(resultado.transacoes[0].descricao, 'IFOOD *IFOOD');
    assert.equal(resultado.transacoes[0].valor, 45.9);
    assert.equal(resultado.transacoes[0].dia, 14);
    assert.equal(resultado.transacoes[0].mes, 6);
  });

  test('herda a data quando ela vem em linha separada', () => {
    const resultado = extrairTransacoesNubank(
      linhas(
        '14 JUN',
        'IFOOD *IFOOD R$ 45,90',
        'UBER *TRIP R$ 23,40',
        '15 JUN',
        'PADARIA R$ 12,00'
      )
    );

    assert.equal(resultado.transacoes.length, 3);
    assert.deepEqual(
      resultado.transacoes.map((t) => t.dia),
      [14, 14, 15]
    );
  });

  test('separa créditos e descarta linhas de resumo', () => {
    const resultado = extrairTransacoesNubank(
      linhas(
        'Total a pagar R$ 1.234,56',
        'Vencimento 10 JUL 2026',
        '01 JUL Pagamento recebido R$ 800,00',
        '02 JUL Estorno de IFOOD R$ 45,90',
        '03 JUL SUPERMERCADO ABC R$ 250,00',
        'Limite disponivel R$ 3.000,00'
      )
    );

    assert.equal(resultado.transacoes.length, 1);
    assert.equal(resultado.transacoes[0].descricao, 'SUPERMERCADO ABC');
    assert.equal(resultado.creditos.length, 2);
  });

  test('trata valor negativo como crédito', () => {
    const resultado = extrairTransacoesNubank(linhas('05 JUL AJUSTE DA LOJA -R$ 30,00'));

    assert.equal(resultado.transacoes.length, 0);
    assert.equal(resultado.creditos.length, 1);
    assert.equal(resultado.creditos[0].valor, -30);
  });

  test('detecta parcelamento ponta a ponta', () => {
    const resultado = extrairTransacoesNubank(
      linhas('20 JUN MAGAZINE LUIZA - Parcela 3 de 10 R$ 150,00')
    );

    assert.deepEqual(resultado.transacoes[0].parcelamento, {
      parcelaAtual: 3,
      parcelaTotal: 10,
    });
  });

  test('não confunde emissor desconhecido com Nubank', () => {
    const resultado = extrairTransacoesNubank(
      linhas('Banco Qualquer S.A.', '10 JUN LOJA X R$ 10,00')
    );

    assert.equal(resultado.pareceFatura, false);
  });

  test('fatura sem transação nenhuma não inventa dados', () => {
    const resultado = extrairTransacoesNubank(linhas('Nubank', 'Nada por aqui'));

    assert.equal(resultado.transacoes.length, 0);
    assert.equal(resultado.creditos.length, 0);
  });
});
