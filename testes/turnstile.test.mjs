import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { verificarTurnstile } from '../functions/_turnstile.ts';

/** fetch de mentira que responde com o JSON dado e registra o que recebeu. */
function fetchFalso(json, { ok = true, status = 200, lancar = false } = {}) {
  const chamadas = [];
  const fn = async (url, init) => {
    chamadas.push({ url, init });
    if (lancar) throw new Error('rede caiu');
    return {
      ok,
      status,
      json: async () => json,
    };
  };
  fn.chamadas = chamadas;
  return fn;
}

describe('verificarTurnstile', () => {
  test('token vazio nem chama a Cloudflare', async () => {
    const fetchFn = fetchFalso({ success: true });
    const r = await verificarTurnstile('', 'segredo', undefined, fetchFn);
    assert.equal(r.sucesso, false);
    assert.deepEqual(r.codigos, ['missing-input-response']);
    assert.equal(fetchFn.chamadas.length, 0);
  });

  test('sucesso quando a Cloudflare confirma', async () => {
    const r = await verificarTurnstile(
      'tok',
      'segredo',
      '1.2.3.4',
      fetchFalso({ success: true })
    );
    assert.equal(r.sucesso, true);
  });

  test('falha quando a Cloudflare recusa, propagando os códigos', async () => {
    const r = await verificarTurnstile(
      'tok',
      'segredo',
      undefined,
      fetchFalso({ success: false, 'error-codes': ['invalid-input-response'] })
    );
    assert.equal(r.sucesso, false);
    assert.deepEqual(r.codigos, ['invalid-input-response']);
  });

  test('envia secret, response e remoteip no corpo', async () => {
    const fetchFn = fetchFalso({ success: true });
    await verificarTurnstile('tok123', 'meu-segredo', '9.9.9.9', fetchFn);

    const corpo = fetchFn.chamadas[0].init.body;
    assert.match(corpo, /secret=meu-segredo/);
    assert.match(corpo, /response=tok123/);
    assert.match(corpo, /remoteip=9.9.9.9/);
  });

  test('omite remoteip quando não há IP', async () => {
    const fetchFn = fetchFalso({ success: true });
    await verificarTurnstile('tok', 'segredo', undefined, fetchFn);
    assert.equal(fetchFn.chamadas[0].init.body.includes('remoteip'), false);
  });

  test('erro de rede vira falha, não exceção', async () => {
    const r = await verificarTurnstile(
      'tok',
      'segredo',
      undefined,
      fetchFalso({}, { lancar: true })
    );
    assert.equal(r.sucesso, false);
    assert.deepEqual(r.codigos, ['erro-de-rede']);
  });

  test('resposta HTTP não-ok vira falha', async () => {
    const r = await verificarTurnstile(
      'tok',
      'segredo',
      undefined,
      fetchFalso({}, { ok: false, status: 500 })
    );
    assert.equal(r.sucesso, false);
    assert.deepEqual(r.codigos, ['http-500']);
  });
});
