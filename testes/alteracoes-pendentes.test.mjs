import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { mesmoConteudo } from '../src/lib/historico.ts';
import {
  adicionarGanho,
  alternarBancoPago,
  alternarGastoPago,
  recategorizar,
} from '../src/lib/editarRelatorio.ts';
import { aplicarOcultos } from '../src/lib/simulacao.ts';

function relatorio() {
  return {
    competencia: '2026-07',
    totalGasto: 1100,
    ganhos: [],
    transacoes: [
      { id: 'a', descricao: 'IFOOD', valor: 100, categoria: 'Alimentação', origem: 'fatura', banco: 'Nubank' },
      { id: 'm', descricao: 'Aluguel', valor: 1000, categoria: 'Casa/Moradia', origem: 'manual' },
    ],
  };
}

describe('alterações pendentes (mesmoConteudo)', () => {
  test('o mesmo relatório não tem alteração', () => {
    const r = relatorio();
    assert.equal(mesmoConteudo(r, r), true);
    assert.equal(mesmoConteudo(r, relatorio()), true);
  });

  test('recategorizar, ganho, banco pago e gasto pago contam como alteração', () => {
    const r = relatorio();
    assert.equal(mesmoConteudo(r, recategorizar(r, 'a', 'Lazer')), false);
    assert.equal(mesmoConteudo(r, adicionarGanho(r, { descricao: 'Salário', valor: 5000 })), false);
    assert.equal(mesmoConteudo(r, alternarBancoPago(r, 'Nubank')), false);
    assert.equal(mesmoConteudo(r, alternarGastoPago(r, 'm')), false);
  });

  test('desfazer a mudança volta a não ter alteração', () => {
    const r = relatorio();
    const ida = alternarGastoPago(r, 'm');
    assert.equal(mesmoConteudo(r, alternarGastoPago(ida, 'm')), true);
  });

  test('o que só existe na tela não conta: despesas fixas e gastos ocultos', () => {
    const r = relatorio();
    const comFixa = {
      ...r,
      transacoes: [
        ...r.transacoes,
        { id: 'fixa-1', descricao: 'Internet', valor: 100, categoria: 'Serviços', origem: 'fixa' },
      ],
    };
    assert.equal(mesmoConteudo(r, comFixa), true);
    // A simulação de economia só existe na tela, não mexe no relatório que é salvo.
    aplicarOcultos(r, new Set(['a']));
    assert.equal(mesmoConteudo(r, relatorio()), true);
  });
});
