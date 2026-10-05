import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { removerPii, removerPiiDasLinhas } from '../src/lib/pii.ts';

describe('removerPii', () => {
  test('remove CPF pontuado', () => {
    const { texto } = removerPii('CPF 123.456.789-00');
    assert.equal(/\d{3}\.\d{3}\.\d{3}-\d{2}/.test(texto), false);
  });

  test('remove número de cartão', () => {
    const { texto } = removerPii('Cartao 4111 1111 1111 1111');
    assert.equal(texto.includes('4111'), false);
  });

  test('remove cartão mascarado', () => {
    const { texto } = removerPii('Final **** 9876');
    assert.equal(texto.includes('9876'), false);
  });

  test('remove e-mail', () => {
    const { texto } = removerPii('contato fulano@exemplo.com.br');
    assert.equal(texto.includes('@'), false);
  });

  test('apaga o nome do titular mas preserva o rótulo', () => {
    const { texto } = removerPii('Titular: FULANO DE TAL DA SILVA');
    assert.equal(texto.includes('FULANO'), false);
    assert.equal(texto.toLowerCase().includes('titular'), true);
  });

  test('preserva descrição e valor da transação', () => {
    const { texto } = removerPii('IFOOD *IFOOD R$ 45,90');
    assert.equal(texto.includes('IFOOD'), true);
    assert.equal(texto.includes('45,90'), true);
  });

  test('não destrói loja que tem "cliente" no nome', () => {
    // "cliente" ficou fora das regras justamente por ser palavra comum em
    // nome de estabelecimento.
    const { texto } = removerPii('CLIENTE FELIZ LTDA R$ 30,00');
    assert.equal(texto.includes('CLIENTE FELIZ'), true);
  });

  test('relata o que foi removido, por tipo', () => {
    const { removidos } = removerPii('CPF 123.456.789-00 e cartao 4111 1111 1111 1111');
    assert.equal(removidos.cpf, 1);
    assert.equal(removidos.cartao, 1);
  });
});

describe('removerPiiDasLinhas', () => {
  test('soma as remoções de todas as linhas', () => {
    const { linhas, removidos } = removerPiiDasLinhas([
      'CPF 111.222.333-44',
      'CPF 555.666.777-88',
      'PADARIA R$ 10,00',
    ]);

    assert.equal(removidos.cpf, 2);
    assert.equal(linhas.length, 3);
    assert.equal(linhas[2], 'PADARIA R$ 10,00');
  });
});
