import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { converterValorBr, numeroDoMes, formatarBrl } from '../src/lib/formato.ts';

describe('converterValorBr', () => {
  test('valor com separador de milhar', () => {
    assert.equal(converterValorBr('R$ 1.234,56'), 1234.56);
  });

  test('valor simples, sem símbolo', () => {
    assert.equal(converterValorBr('45,90'), 45.9);
  });

  test('negativo com sinal antes', () => {
    assert.equal(converterValorBr('-R$ 50,00'), -50);
  });

  test('negativo com sinal depois', () => {
    assert.equal(converterValorBr('R$ 50,00-'), -50);
  });

  test('texto sem número devolve null em vez de NaN', () => {
    assert.equal(converterValorBr('abc'), null);
  });

  test('milhões', () => {
    assert.equal(converterValorBr('R$ 1.234.567,89'), 1234567.89);
  });
});

describe('numeroDoMes', () => {
  test('abreviação em maiúsculas', () => {
    assert.equal(numeroDoMes('JUN'), 6);
  });

  test('abreviação em minúsculas', () => {
    assert.equal(numeroDoMes('dez'), 12);
  });

  test('mês por extenso com acento', () => {
    assert.equal(numeroDoMes('março'), 3);
  });

  test('texto que não é mês', () => {
    assert.equal(numeroDoMes('XYZ'), null);
  });
});

describe('formatarBrl', () => {
  test('formata em real', () => {
    // O separador do pt-BR é espaço não-quebrável, por isso a normalização.
    assert.equal(formatarBrl(1234.5).replace(/ /g, ' '), 'R$ 1.234,50');
  });
});
