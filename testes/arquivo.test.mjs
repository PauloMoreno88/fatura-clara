import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { validarArquivo } from '../src/lib/arquivo.ts';

/** Cria um objeto com a forma mínima de File que validarArquivo consome. */
const arquivo = (name, type, size = 1000) => ({ name, type, size });

describe('validarArquivo', () => {
  test('aceita PDF com type application/pdf', () => {
    assert.equal(validarArquivo(arquivo('fatura.pdf', 'application/pdf')), null);
  });

  test('aceita PDF com type vazio (navegador não sniffou)', () => {
    assert.equal(validarArquivo(arquivo('fatura.pdf', '')), null);
  });

  test('aceita PDF reportado como octet-stream (o bug que quebrava faturas reais)', () => {
    assert.equal(validarArquivo(arquivo('fatura.pdf', 'application/octet-stream')), null);
  });

  test('aceita extensão em maiúsculas', () => {
    assert.equal(validarArquivo(arquivo('FATURA.PDF', 'application/octet-stream')), null);
  });

  test('recusa arquivo que não é PDF', () => {
    assert.equal(validarArquivo(arquivo('foto.jpg', 'image/jpeg')), 'tipo');
  });

  test('recusa PDF acima de 10 MB', () => {
    assert.equal(
      validarArquivo(arquivo('fatura.pdf', 'application/pdf', 11 * 1024 * 1024)),
      'tamanho'
    );
  });
});
