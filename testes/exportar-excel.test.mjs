import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  sanitizarCelula,
  montarLinhasDaPlanilha,
  nomeDoArquivoExcel,
} from '../src/lib/exportarExcel.ts';

describe('sanitizarCelula', () => {
  test('prefixa fórmula que começa com =', () => {
    assert.equal(sanitizarCelula('=SOMA(A1:A9)'), "'=SOMA(A1:A9)");
  });

  test('prefixa os outros gatilhos (+ - @)', () => {
    assert.equal(sanitizarCelula('+1'), "'+1");
    assert.equal(sanitizarCelula('-cmd'), "'-cmd");
    assert.equal(sanitizarCelula('@import'), "'@import");
  });

  test('prefixa tab e retorno de carro no início', () => {
    assert.equal(sanitizarCelula('\tX'), "'\tX");
    assert.equal(sanitizarCelula('\rX'), "'\rX");
  });

  test('deixa texto normal intacto', () => {
    assert.equal(sanitizarCelula('IFOOD *IFOOD'), 'IFOOD *IFOOD');
    assert.equal(sanitizarCelula('PADARIA CENTRAL'), 'PADARIA CENTRAL');
  });

  test('não mexe em string vazia', () => {
    assert.equal(sanitizarCelula(''), '');
  });
});

describe('montarLinhasDaPlanilha', () => {
  const relatorio = {
    competencia: '2026-07',
    totalGasto: 200,
    ganhos: [],
    transacoes: [
      {
        id: '1',
        descricao: '=MALICIOSO()',
        valor: 45.9,
        data: '2026-06-14',
        categoria: 'Alimentação',
        origem: 'fatura',
      },
      {
        id: '2',
        descricao: 'MAGAZINE',
        valor: 150,
        categoria: 'Compras/Varejo',
        origem: 'fatura',
        parcelamento: { parcelaAtual: 3, parcelaTotal: 10 },
      },
    ],
  };

  test('gera uma linha por transação com as colunas certas', () => {
    const linhas = montarLinhasDaPlanilha(relatorio);
    assert.equal(linhas.length, 2);
    assert.deepEqual(Object.keys(linhas[0]), [
      'Descrição',
      'Categoria',
      'Banco',
      'Valor',
      'Data',
      'Parcela',
    ]);
  });

  test('sanitiza a descrição maliciosa', () => {
    const linhas = montarLinhasDaPlanilha(relatorio);
    assert.equal(linhas[0]['Descrição'], "'=MALICIOSO()");
  });

  test('valor sai como número, não texto', () => {
    const linhas = montarLinhasDaPlanilha(relatorio);
    assert.equal(typeof linhas[0]['Valor'], 'number');
    assert.equal(linhas[0]['Valor'], 45.9);
  });

  test('formata a parcela quando existe, vazio quando não', () => {
    const linhas = montarLinhasDaPlanilha(relatorio);
    assert.equal(linhas[0]['Parcela'], '');
    assert.equal(linhas[1]['Parcela'], '3/10');
  });

  test('transação sem data vira célula vazia', () => {
    const linhas = montarLinhasDaPlanilha({
      ...relatorio,
      transacoes: [{ ...relatorio.transacoes[1], data: undefined }],
    });
    assert.equal(linhas[0]['Data'], '');
  });
});

describe('nomeDoArquivoExcel', () => {
  test('usa a competência', () => {
    assert.equal(
      nomeDoArquivoExcel({
        competencia: '2026-07',
        totalGasto: 0,
        ganhos: [],
        transacoes: [],
      }),
      'spybank-2026-07.xlsx'
    );
  });

  test('sem competência, cai num nome genérico', () => {
    assert.equal(
      nomeDoArquivoExcel({ totalGasto: 0, ganhos: [], transacoes: [] }),
      'spybank-relatorio.xlsx'
    );
  });
});
