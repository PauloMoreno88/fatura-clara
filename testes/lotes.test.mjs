import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  MODELO_ALTERNATIVO,
  MODELO_PADRAO,
  categorizarEmLotes,
  comNovasTentativas,
  modeloDaTentativa,
  dividirEmLotes,
  LOTES_EM_PARALELO,
  TAMANHO_DO_LOTE,
  TIMEOUT_MS,
} from '../functions/_categorizacao.ts';

/**
 * Regressão do erro 502: 50 descrições numa chamada só levavam 17 a 30 s no Gemini e estouravam o
 * limite de 20 s do servidor. Agora o pedido é dividido em lotes pequenos que rodam em paralelo.
 */
const descricoes = (n) => Array.from({ length: n }, (_, i) => `LOJA ${i}`);
const todasMercado = (lote) => lote.map(() => 'Mercado');

describe('dividirEmLotes', () => {
  test('divide respeitando o tamanho e preserva a ordem', () => {
    const lotes = dividirEmLotes([1, 2, 3, 4, 5], 2);
    assert.deepEqual(lotes, [[1, 2], [3, 4], [5]]);
  });

  test('lista vazia não gera lote; lista menor que o lote gera um só', () => {
    assert.deepEqual(dividirEmLotes([], 20), []);
    assert.deepEqual(dividirEmLotes([1, 2], 20), [[1, 2]]);
  });
});

describe('categorizarEmLotes', () => {
  test('devolve uma categoria por descrição, na ordem original', async () => {
    const entrada = descricoes(45);
    // A categoria devolvida carrega o número da loja, para provar que a ordem foi preservada.
    const r = await categorizarEmLotes(entrada, async (lote) => lote.map((d) => (Number(d.slice(5)) % 2 ? 'Lazer' : 'Mercado')));
    assert.equal(r.categorias.length, 45);
    r.categorias.forEach((c, i) => assert.equal(c, i % 2 ? 'Lazer' : 'Mercado', `posição ${i}`));
    assert.equal(r.totalDeLotes, 3); // 20 + 20 + 5
    assert.equal(r.lotesComFalha, 0);
  });

  test('um lote que falha vira "Outros" só nele; os outros continuam valendo', async () => {
    const r = await categorizarEmLotes(descricoes(60), async (lote) => {
      if (lote[0] === 'LOJA 20') throw new Error('gemini respondeu 503'); // o segundo lote
      return todasMercado(lote);
    });
    assert.equal(r.lotesComFalha, 1);
    assert.equal(r.categorias.slice(0, 20).every((c) => c === 'Mercado'), true);
    assert.equal(r.categorias.slice(20, 40).every((c) => c === 'Outros'), true);
    assert.equal(r.categorias.slice(40).every((c) => c === 'Mercado'), true);
    // As posições do lote que falhou voltam para a tela avisar e marcar "sem categoria".
    assert.deepEqual(r.semCategoria, Array.from({ length: 20 }, (_, i) => 20 + i));
  });

  test('sem falha, nenhuma posição fica sem categoria', async () => {
    const r = await categorizarEmLotes(descricoes(30), async (lote) => todasMercado(lote));
    assert.deepEqual(r.semCategoria, []);
  });

  test('lote que devolve quantidade errada é tratado como falha, sem desalinhar os vizinhos', async () => {
    const r = await categorizarEmLotes(descricoes(40), async (lote) =>
      lote[0] === 'LOJA 0' ? ['Mercado'] : todasMercado(lote)
    );
    assert.equal(r.lotesComFalha, 1);
    assert.equal(r.categorias.length, 40);
    assert.equal(r.categorias.slice(0, 20).every((c) => c === 'Outros'), true);
    assert.equal(r.categorias.slice(20).every((c) => c === 'Mercado'), true);
  });

  test('se todos falham, avisa (quem chama decide que é erro)', async () => {
    const r = await categorizarEmLotes(descricoes(40), async () => {
      throw new Error('fora do ar');
    });
    assert.equal(r.lotesComFalha, r.totalDeLotes);
    assert.equal(r.categorias.every((c) => c === 'Outros'), true);
  });

  test('nunca roda mais lotes ao mesmo tempo que o limite', async () => {
    let ativos = 0;
    let pico = 0;
    await categorizarEmLotes(
      descricoes(200),
      async (lote) => {
        ativos++;
        pico = Math.max(pico, ativos);
        await new Promise((r) => setTimeout(r, 5));
        ativos--;
        return todasMercado(lote);
      },
      { tamanhoDoLote: 10, paralelo: 3 }
    );
    assert.equal(pico, 3);
  });

  test('de fato roda em paralelo (o tempo total é de uma rodada, não da soma)', async () => {
    const t0 = Date.now();
    await categorizarEmLotes(descricoes(60), async (lote) => {
      await new Promise((r) => setTimeout(r, 100));
      return todasMercado(lote);
    });
    // 3 lotes de 100 ms em paralelo: ~100 ms. Em série seriam ~300 ms.
    assert.ok(Date.now() - t0 < 250, `demorou ${Date.now() - t0} ms`);
  });

  test('entrada vazia não chama o Gemini', async () => {
    let chamadas = 0;
    const r = await categorizarEmLotes([], async (l) => {
      chamadas++;
      return todasMercado(l);
    });
    assert.equal(chamadas, 0);
    assert.deepEqual(r.categorias, []);
    assert.equal(r.totalDeLotes, 0);
  });
});

describe('limites configurados', () => {
  test('um lote cabe folgado no tempo limite (pior caso medido: ~0,6 s por item)', () => {
    assert.ok(TAMANHO_DO_LOTE * 600 < TIMEOUT_MS, 'o lote precisa caber no timeout');
    assert.ok(LOTES_EM_PARALELO >= 4);
  });
});

describe('novas tentativas quando o Gemini está sobrecarregado', () => {
  const semEspera = () => Promise.resolve();
  const sobrecarga = Object.assign(new Error('503'), { status: 503 });
  const repetirSe503 = (erro) => erro.status === 503;

  test('sobrecarga momentânea: tenta de novo e devolve o resultado', async () => {
    let chamadas = 0;
    const r = await comNovasTentativas(
      async () => {
        chamadas++;
        if (chamadas < 3) throw sobrecarga;
        return 'ok';
      },
      repetirSe503,
      [1, 1],
      semEspera
    );
    assert.equal(r, 'ok');
    assert.equal(chamadas, 3);
  });

  test('desiste depois da última tentativa e sobe o erro', async () => {
    let chamadas = 0;
    await assert.rejects(
      comNovasTentativas(
        async () => {
          chamadas++;
          throw sobrecarga;
        },
        repetirSe503,
        [1, 1],
        semEspera
      ),
      sobrecarga
    );
    assert.equal(chamadas, 3);
  });

  test('erro que não vale repetir (ex.: chave inválida) sobe na hora', async () => {
    let chamadas = 0;
    const chave = Object.assign(new Error('403'), { status: 403 });
    await assert.rejects(
      comNovasTentativas(
        async () => {
          chamadas++;
          throw chave;
        },
        repetirSe503,
        [1, 1],
        semEspera
      )
    );
    assert.equal(chamadas, 1);
  });

  test('as tentativas alternam entre os dois aliases -latest', () => {
    assert.equal(modeloDaTentativa(MODELO_PADRAO, 0), MODELO_PADRAO);
    assert.equal(modeloDaTentativa(MODELO_PADRAO, 1), MODELO_ALTERNATIVO);
    assert.equal(modeloDaTentativa(MODELO_PADRAO, 2), MODELO_PADRAO);
    assert.equal(modeloDaTentativa(MODELO_ALTERNATIVO, 1), MODELO_PADRAO);
    assert.ok(MODELO_ALTERNATIVO.endsWith('-latest'));
  });
});
