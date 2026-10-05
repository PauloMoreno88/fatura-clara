import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { localDoSeletorDeMes } from '../src/lib/mesDoRelatorio.ts';

describe('localDoSeletorDeMes', () => {
  test('mês veio da fatura: sem seletor, logado ou não', () => {
    assert.equal(localDoSeletorDeMes('2026-09', true), 'nenhum');
    assert.equal(localDoSeletorDeMes('2026-09', false), 'nenhum');
  });

  test('sem mês e logado: o seletor fica no resumo', () => {
    assert.equal(localDoSeletorDeMes(undefined, true), 'resumo');
  });

  test('sem mês e sem login: não há seletor (não há o que usar o mês)', () => {
    assert.equal(localDoSeletorDeMes(undefined, false), 'nenhum');
  });
});
