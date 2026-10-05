import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  calcularTetoDeSaida,
  lerNumero,
  montarCorpoDoPedido,
  reconciliar,
  validarEntrada,
  TETO_TOKENS_SAIDA,
  MAX_CHARS_POR_DESCRICAO,
} from '../functions/_categorizacao.ts';
import { CATEGORIAS } from '../src/types/index.ts';

const LIMITES = { maxTransacoes: 300, maxChars: 40000 };

describe('validarEntrada', () => {
  test('aceita uma lista de descrições', () => {
    const r = validarEntrada({ descricoes: ['IFOOD', 'UBER'] }, LIMITES);
    assert.deepEqual(r, { descricoes: ['IFOOD', 'UBER'] });
  });

  test('recusa corpo que não é objeto', () => {
    assert.equal(validarEntrada('texto solto', LIMITES).status, 400);
    assert.equal(validarEntrada(null, LIMITES).status, 400);
  });

  test('recusa quando descricoes não é array', () => {
    assert.equal(validarEntrada({ descricoes: 'IFOOD' }, LIMITES).status, 400);
  });

  test('recusa item que não é string', () => {
    assert.equal(validarEntrada({ descricoes: ['ok', 42] }, LIMITES).status, 400);
  });

  test('recusa lista vazia', () => {
    const r = validarEntrada({ descricoes: [] }, LIMITES);
    assert.equal(r.erro, 'entrada-vazia');
    assert.equal(r.status, 400);
  });

  test('recusa lista acima do teto de transações', () => {
    const muitas = Array.from({ length: 11 }, () => 'LOJA');
    const r = validarEntrada(
      { descricoes: muitas },
      { maxTransacoes: 10, maxChars: 40000 }
    );
    assert.equal(r.erro, 'entrada-grande-demais');
    assert.equal(r.status, 413);
  });

  test('recusa quando o total de caracteres estoura', () => {
    const r = validarEntrada(
      { descricoes: ['a'.repeat(100), 'b'.repeat(100)] },
      { maxTransacoes: 300, maxChars: 150 }
    );
    assert.equal(r.erro, 'entrada-grande-demais');
  });

  test('trunca descrição gigante em vez de recusar', () => {
    const r = validarEntrada({ descricoes: ['x'.repeat(5000)] }, LIMITES);
    assert.equal(r.descricoes[0].length, MAX_CHARS_POR_DESCRICAO);
  });

  test('remove espaço em volta', () => {
    const r = validarEntrada({ descricoes: ['  IFOOD  '] }, LIMITES);
    assert.equal(r.descricoes[0], 'IFOOD');
  });
});

describe('calcularTetoDeSaida', () => {
  test('cresce com a quantidade de itens', () => {
    assert.ok(calcularTetoDeSaida(100) > calcularTetoDeSaida(10));
  });

  test('nunca passa do teto rígido', () => {
    assert.equal(calcularTetoDeSaida(100000), TETO_TOKENS_SAIDA);
  });
});

describe('montarCorpoDoPedido', () => {
  const corpo = montarCorpoDoPedido(['IFOOD *IFOOD', 'UBER *TRIP']);

  test('prende a saída ao enum de categorias', () => {
    const item = corpo.generationConfig.responseSchema.properties.resultados.items;
    assert.deepEqual(item.properties.categoria.enum, [...CATEGORIAS]);
  });

  test('não envia thinkingConfig (os flash-lite novos rejeitam com 400)', () => {
    assert.equal('thinkingConfig' in corpo.generationConfig, false);
  });

  test('limita o output, que é o freio de custo', () => {
    assert.ok(corpo.generationConfig.maxOutputTokens > 0);
  });

  test('usa temperatura zero', () => {
    assert.equal(corpo.generationConfig.temperature, 0);
  });

  test('envia as descrições indexadas e nada além delas', () => {
    const enviado = corpo.contents[0].parts[0].text;
    assert.deepEqual(JSON.parse(enviado), [
      { indice: 0, descricao: 'IFOOD *IFOOD' },
      { indice: 1, descricao: 'UBER *TRIP' },
    ]);
    // Nenhum valor monetário deve aparecer no que sai do navegador.
    assert.equal(/\d+,\d{2}/.test(enviado), false);
  });
});

describe('reconciliar', () => {
  const resposta = (resultados) => JSON.stringify({ resultados });

  test('mapeia as categorias pela posição', () => {
    const r = reconciliar(
      resposta([
        { indice: 0, categoria: 'Alimentação' },
        { indice: 1, categoria: 'Transporte' },
      ]),
      2
    );
    assert.deepEqual(r, ['Alimentação', 'Transporte']);
  });

  test('devolve sempre a quantidade pedida, mesmo se o modelo pular itens', () => {
    const r = reconciliar(resposta([{ indice: 1, categoria: 'Mercado' }]), 3);
    assert.deepEqual(r, ['Outros', 'Mercado', 'Outros']);
  });

  test('respeita a ordem mesmo com resposta embaralhada', () => {
    const r = reconciliar(
      resposta([
        { indice: 2, categoria: 'Saúde' },
        { indice: 0, categoria: 'Lazer' },
      ]),
      3
    );
    assert.deepEqual(r, ['Lazer', 'Outros', 'Saúde']);
  });

  test('ignora categoria inventada fora do enum', () => {
    const r = reconciliar(resposta([{ indice: 0, categoria: 'Criptomoedas' }]), 1);
    assert.deepEqual(r, ['Outros']);
  });

  test('ignora índice fora da faixa', () => {
    const r = reconciliar(
      resposta([
        { indice: 99, categoria: 'Lazer' },
        { indice: -1, categoria: 'Lazer' },
      ]),
      2
    );
    assert.deepEqual(r, ['Outros', 'Outros']);
  });

  test('ignora item malformado sem derrubar o resto', () => {
    const r = reconciliar(
      resposta([null, 'texto', { indice: 1, categoria: 'Mercado' }]),
      2
    );
    assert.deepEqual(r, ['Outros', 'Mercado']);
  });

  test('rejeita resposta que não é JSON', () => {
    assert.throws(() => reconciliar('isto nao e json', 1));
  });

  test('rejeita JSON sem o campo resultados', () => {
    assert.throws(() => reconciliar(JSON.stringify({ outra: [] }), 1));
  });
});

describe('lerNumero', () => {
  test('usa o padrão quando a variável não está definida', () => {
    assert.equal(lerNumero(undefined, 300), 300);
  });

  test('usa o padrão quando o valor não é número', () => {
    assert.equal(lerNumero('muitos', 300), 300);
  });

  test('recusa zero e negativo', () => {
    assert.equal(lerNumero('0', 300), 300);
    assert.equal(lerNumero('-5', 300), 300);
  });

  test('aceita valor válido', () => {
    assert.equal(lerNumero('50', 300), 50);
  });
});
