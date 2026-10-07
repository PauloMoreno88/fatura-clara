import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  formatarCompetencia,
  formatarPorcentagem,
  formatarDiaMes,
} from '../src/lib/formato.ts';
import { respostaCategorizacaoSchema } from '../src/lib/schema.ts';

describe('formatarCompetencia', () => {
  test('mês por extenso', () => {
    assert.equal(formatarCompetencia('2026-07'), 'julho de 2026');
  });

  test('mês com acento', () => {
    assert.equal(formatarCompetencia('2026-03'), 'março de 2026');
  });

  test('indefinido devolve null', () => {
    assert.equal(formatarCompetencia(undefined), null);
  });

  test('mês fora da faixa devolve null', () => {
    assert.equal(formatarCompetencia('2026-13'), null);
  });
});

describe('formatarPorcentagem', () => {
  test('arredonda para inteiro', () => {
    assert.equal(formatarPorcentagem(0.234), '23%');
    assert.equal(formatarPorcentagem(0.5), '50%');
  });
});

describe('formatarDiaMes', () => {
  test('extrai dia/mês do ISO', () => {
    assert.equal(formatarDiaMes('2026-07-14'), '14/07');
  });

  test('sem data devolve string vazia', () => {
    assert.equal(formatarDiaMes(undefined), '');
  });
});

describe('respostaCategorizacaoSchema', () => {
  test('aceita resposta válida', () => {
    const r = respostaCategorizacaoSchema.safeParse({
      categorias: ['Alimentação', 'Transporte'],
    });
    assert.equal(r.success, true);
  });

  test('lê as posições sem categoria; resposta antiga (sem o campo) vale como nenhuma', () => {
    const nova = respostaCategorizacaoSchema.parse({ categorias: ['Outros', 'Lazer'], semCategoria: [0] });
    assert.deepEqual(nova.semCategoria, [0]);
    const antiga = respostaCategorizacaoSchema.parse({ categorias: ['Lazer'] });
    assert.deepEqual(antiga.semCategoria, []);
    assert.equal(respostaCategorizacaoSchema.safeParse({ categorias: [], semCategoria: [-1] }).success, false);
  });

  test('rejeita categoria fora do enum', () => {
    const r = respostaCategorizacaoSchema.safeParse({
      categorias: ['Criptomoedas'],
    });
    assert.equal(r.success, false);
  });

  test('rejeita formato sem o campo categorias', () => {
    const r = respostaCategorizacaoSchema.safeParse({ outra: [] });
    assert.equal(r.success, false);
  });

  test('rejeita categorias que não é array', () => {
    const r = respostaCategorizacaoSchema.safeParse({ categorias: 'Alimentação' });
    assert.equal(r.success, false);
  });
});
