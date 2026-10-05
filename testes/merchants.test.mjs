import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { categoriaConhecida, chaveDeBusca } from '../src/lib/merchants.ts';

describe('chaveDeBusca', () => {
  test('remove acento, espaço e pontuação', () => {
    assert.equal(chaveDeBusca('MP *MERCADOLIVRE'), 'mpmercadolivre');
    assert.equal(chaveDeBusca('Farmácia São João'), 'farmaciasaojoao');
  });
});

describe('categoriaConhecida', () => {
  test('reconhece marca com prefixo de adquirente', () => {
    assert.equal(categoriaConhecida('MP *MERCADOLIVRE'), 'Compras/Varejo');
    assert.equal(categoriaConhecida('EC *IFOOD'), 'Alimentação');
    assert.equal(categoriaConhecida('IFOOD *IFOOD SP'), 'Alimentação');
  });

  test('reconhece marca colada em sufixo', () => {
    assert.equal(categoriaConhecida('MERCADOLIVRE*3PRODUTOS'), 'Compras/Varejo');
  });

  test('categoriza várias lojas comuns corretamente', () => {
    assert.equal(categoriaConhecida('NETFLIX.COM'), 'Assinaturas');
    assert.equal(categoriaConhecida('UBER *TRIP'), 'Transporte');
    assert.equal(categoriaConhecida('DROGARIA SAO PAULO'), 'Saúde');
    assert.equal(categoriaConhecida('POSTO IPIRANGA'), 'Transporte');
    assert.equal(categoriaConhecida('RENNER FILIAL 22'), 'Vestuário');
    assert.equal(categoriaConhecida('ASSAI ATACADISTA'), 'Mercado');
    assert.equal(categoriaConhecida('AMAZON BR'), 'Compras/Varejo');
  });

  test('devolve null para loja desconhecida (vai ao LLM)', () => {
    assert.equal(categoriaConhecida('LOJA DO ZE LTDA'), null);
    assert.equal(categoriaConhecida('COMERCIAL XYZ 4432'), null);
  });

  test('não casa marca curta dentro de palavra maior', () => {
    // "cea" (C&A) não deve casar em "farmacea" nem "oceano".
    assert.notEqual(categoriaConhecida('FARMACEA MANIPULACAO'), 'Vestuário');
    assert.notEqual(categoriaConhecida('OCEANO AZUL POUSADA'), 'Vestuário');
  });

  test('string vazia devolve null', () => {
    assert.equal(categoriaConhecida(''), null);
  });
});
