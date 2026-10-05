import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { visualmenteOculto } from '../src/theme/a11y.ts';

/**
 * Regressão: no `sx` do MUI, `width: 1` vira 100% e `margin: -1` vira -8px.
 * O estilo "visualmente oculto" chegou a ocupar a tela inteira por isso, e criou
 * rolagem lateral e vertical em todas as telas. Estes valores precisam ser pixels.
 */
describe('visualmenteOculto', () => {
  test('largura e altura são 1px de verdade, não 100%', () => {
    assert.equal(visualmenteOculto.width, '1px');
    assert.equal(visualmenteOculto.height, '1px');
  });

  test('a margem negativa é -1px (e não múltiplo do espaçamento do tema)', () => {
    assert.equal(visualmenteOculto.margin, '-1px');
  });

  test('continua escondido: sem overflow, recortado e fora do fluxo', () => {
    assert.equal(visualmenteOculto.position, 'absolute');
    assert.equal(visualmenteOculto.overflow, 'hidden');
    assert.equal(visualmenteOculto.clip, 'rect(0 0 0 0)');
    assert.equal(visualmenteOculto.clipPath, 'inset(50%)');
  });

  test('nenhuma dimensão é número solto (0 a 1 vira porcentagem no MUI)', () => {
    for (const chave of ['width', 'height', 'margin']) {
      assert.equal(typeof visualmenteOculto[chave], 'string', `${chave} deve ser string com unidade`);
    }
  });
});
