import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { bancosDeFatura, cobrancasPorPessoa, faltaPagar, podeCobrar } from '../src/lib/agregados.ts';
import {
  adicionarGanho,
  removerGanho,
  definirCobrarDe,
  alternarBancoPago,
  alternarCobrancaRecebida,
  alternarGastoPago,
} from '../src/lib/editarRelatorio.ts';
import { faturaEntradaSchema } from '../functions/_faturas.ts';
import { pagamentoFixaSchema } from '../functions/_despesasFixas.ts';
import { contarPagamentos } from '../functions/_pagamentos.ts';

function relatorioBase() {
  return {
    competencia: '2026-07',
    totalGasto: 150,
    ganhos: [],
    transacoes: [
      { id: 'a', descricao: 'IFOOD', valor: 40, categoria: 'Alimentação', origem: 'fatura', banco: 'Nubank' },
      { id: 'b', descricao: 'UBER', valor: 60, categoria: 'Transporte', origem: 'fatura', banco: 'Nubank' },
      { id: 'c', descricao: 'FARMACIA', valor: 50, categoria: 'Saúde', origem: 'fatura', banco: 'C6 Bank' },
    ],
  };
}

describe('cobrar pessoas', () => {
  test('marcar um gasto não muda o total e agrupa por pessoa', () => {
    let r = definirCobrarDe(relatorioBase(), 'a', 'Maria');
    r = definirCobrarDe(r, 'b', 'maria');
    r = definirCobrarDe(r, 'c', 'João');

    assert.equal(r.totalGasto, 150);
    const cobrancas = cobrancasPorPessoa(r.transacoes);
    assert.deepEqual(
      cobrancas.map((c) => [c.pessoa, c.total]),
      [
        ['Maria', 100],
        ['João', 50],
      ]
    );
    // "maria" digitada depois reaproveita a grafia da primeira marcação.
    assert.equal(r.transacoes.find((t) => t.id === 'b').cobrarDe, 'Maria');
  });

  test('nome vazio remove a marca', () => {
    const marcado = definirCobrarDe(relatorioBase(), 'a', 'Maria');
    const limpo = definirCobrarDe(marcado, 'a', '  ');
    assert.equal('cobrarDe' in limpo.transacoes[0], false);
    assert.deepEqual(cobrancasPorPessoa(limpo.transacoes), []);
  });

  test('estorno, valor negativo e despesa fixa não podem ser cobrados', () => {
    assert.equal(podeCobrar({ origem: 'fatura', valor: 10 }), true);
    assert.equal(podeCobrar({ origem: 'manual', valor: 10 }), true);
    assert.equal(podeCobrar({ origem: 'estorno', valor: -10 }), false);
    assert.equal(podeCobrar({ origem: 'fixa', valor: 10 }), false);
    assert.equal(podeCobrar({ origem: 'fatura', valor: -5 }), false);
  });
});

describe('ganhos', () => {
  test('adiciona e remove da lista', () => {
    let r = adicionarGanho(relatorioBase(), { descricao: ' Salário ', valor: 5000 });
    r = adicionarGanho(r, { descricao: 'Freela', valor: 800 });
    assert.deepEqual(r.ganhos, [
      { descricao: 'Salário', valor: 5000 },
      { descricao: 'Freela', valor: 800 },
    ]);
    r = removerGanho(r, 0);
    assert.deepEqual(r.ganhos, [{ descricao: 'Freela', valor: 800 }]);
  });
});

describe('banco pago', () => {
  test('alterna a marcação', () => {
    let r = alternarBancoPago(relatorioBase(), 'Nubank');
    assert.deepEqual(r.bancosPagos, ['Nubank']);
    r = alternarBancoPago(r, 'C6 Bank');
    assert.deepEqual(r.bancosPagos, ['Nubank', 'C6 Bank']);
    r = alternarBancoPago(r, 'Nubank');
    assert.deepEqual(r.bancosPagos, ['C6 Bank']);
  });
});

describe('gasto manual pago', () => {
  const comManual = () => {
    const r = relatorioBase();
    return {
      ...r,
      totalGasto: 1150,
      transacoes: [
        ...r.transacoes,
        { id: 'm', descricao: 'Aluguel', valor: 1000, categoria: 'Casa/Moradia', origem: 'manual' },
      ],
    };
  };

  test('alterna a marcação sem mudar o total', () => {
    let r = alternarGastoPago(comManual(), 'm');
    assert.equal(r.transacoes.find((t) => t.id === 'm').pago, true);
    assert.equal(r.totalGasto, 1150);
    r = alternarGastoPago(r, 'm');
    assert.equal('pago' in r.transacoes.find((t) => t.id === 'm'), false);
  });

  test('não marca gasto de fatura (esse é pago pelo banco)', () => {
    const r = alternarGastoPago(comManual(), 'a');
    assert.equal(r.transacoes.find((t) => t.id === 'a').pago, undefined);
  });
});

describe('já recebi', () => {
  test('alterna por pessoa sem diferenciar maiúsculas', () => {
    let r = alternarCobrancaRecebida(relatorioBase(), 'Maria');
    assert.deepEqual(r.cobrancasRecebidas, ['Maria']);
    r = alternarCobrancaRecebida(r, 'maria');
    assert.deepEqual(r.cobrancasRecebidas, []);
  });
});

describe('bancos da tabela de pagamentos', () => {
  test('só entram bancos de fatura, não manuais nem fixas', () => {
    const lista = [
      { banco: 'Nubank', total: 10, fracao: 0.5, quantidade: 1 },
      { banco: 'Manuais e fixas', total: 5, fracao: 0.25, quantidade: 1 },
      { banco: 'Banco não informado', total: 5, fracao: 0.25, quantidade: 1 },
    ];
    assert.deepEqual(bancosDeFatura(lista).map((b) => b.banco), ['Nubank']);
  });
});

describe('validação do servidor', () => {
  const base = {
    competencia: '2026-07',
    transacoes: [{ descricao: 'IFOOD', valor: 40, categoria: 'Alimentação', origem: 'fatura' }],
  };

  test('aceita cobrarDe, ganhos e bancosPagos; padrões vazios quando ausentes', () => {
    const sem = faturaEntradaSchema.parse(base);
    assert.deepEqual(sem.bancosPagos, []);
    assert.deepEqual(sem.ganhos, []);
    assert.deepEqual(sem.cobrancasRecebidas, []);

    const com = faturaEntradaSchema.parse({
      ...base,
      transacoes: [{ ...base.transacoes[0], cobrarDe: ' Maria ' }],
      bancosPagos: ['Nubank'],
      cobrancasRecebidas: ['Maria'],
      ganhos: [{ descricao: 'Salário', valor: 5000 }],
    });
    assert.equal(com.transacoes[0].cobrarDe, 'Maria');
    assert.deepEqual(com.bancosPagos, ['Nubank']);
    assert.deepEqual(com.cobrancasRecebidas, ['Maria']);
  });

  test('aceita o "pago" do gasto manual', () => {
    const manual = { descricao: 'Aluguel', valor: 1000, categoria: 'Casa/Moradia', origem: 'manual', pago: true };
    const r = faturaEntradaSchema.parse({ ...base, transacoes: [manual] });
    assert.equal(r.transacoes[0].pago, true);
    assert.equal(faturaEntradaSchema.safeParse({ ...base, transacoes: [{ ...manual, pago: 'sim' }] }).success, false);
  });

  test('rejeita nome de pessoa vazio ou enorme', () => {
    const t = base.transacoes[0];
    assert.equal(faturaEntradaSchema.safeParse({ ...base, transacoes: [{ ...t, cobrarDe: '  ' }] }).success, false);
    assert.equal(
      faturaEntradaSchema.safeParse({ ...base, transacoes: [{ ...t, cobrarDe: 'x'.repeat(61) }] }).success,
      false
    );
  });

  test('pagamento de despesa fixa exige id uuid, mês válido e booleano', () => {
    const id = crypto.randomUUID();
    assert.equal(pagamentoFixaSchema.safeParse({ despesaId: id, mes: '2026-09', pago: true }).success, true);
    assert.equal(pagamentoFixaSchema.safeParse({ despesaId: 'abc', mes: '2026-09', pago: true }).success, false);
    assert.equal(pagamentoFixaSchema.safeParse({ despesaId: id, mes: '2026-13', pago: true }).success, false);
    assert.equal(pagamentoFixaSchema.safeParse({ despesaId: id, mes: '2026-09', pago: 'sim' }).success, false);
  });
});

describe('resumo de pagamentos do mês', () => {
  const regras = [
    { id: 'f1', inicioMes: '2026-01', fimMes: null },
    { id: 'f2', inicioMes: '2026-01', fimMes: '2026-06' },
    { id: 'f3', inicioMes: '2026-08', fimMes: null },
  ];

  test('conta bancos e só as despesas fixas que valem no mês', () => {
    const r = contarPagamentos({
      mes: '2026-07',
      bancos: ['Nubank', 'C6 Bank'],
      bancosPagos: ['Nubank'],
      regras,
      fixasPagas: new Set(['f1', 'f2']),
    });
    // Valem em julho: Nubank, C6 e f1 (f2 acabou em junho, f3 começa em agosto).
    assert.deepEqual(r, { total: 3, pagos: 2 });
  });

  test('banco marcado como pago que não tem mais fatura não conta', () => {
    const r = contarPagamentos({ mes: '2026-07', bancos: ['Nubank'], bancosPagos: ['Inter'], regras: [], fixasPagas: new Set() });
    assert.deepEqual(r, { total: 1, pagos: 0 });
  });

  test('gastos manuais contam como itens a pagar', () => {
    const r = contarPagamentos({
      mes: '2026-07',
      bancos: ['Nubank'],
      bancosPagos: ['Nubank'],
      manuais: [true, false],
      regras: [],
      fixasPagas: new Set(),
    });
    assert.deepEqual(r, { total: 3, pagos: 2 });
  });

  test('sem nada a pagar o total é zero', () => {
    const r = contarPagamentos({ mes: '2026-07', bancos: [], bancosPagos: [], regras: [], fixasPagas: new Set() });
    assert.deepEqual(r, { total: 0, pagos: 0 });
  });
});

describe('falta pagar (resumo da aba Pagamentos)', () => {
  test('soma faturas, gastos manuais e fixas que ainda não foram pagos', () => {
    const r = faltaPagar({
      bancos: [
        { banco: 'Nubank', total: 100, quantidade: 2, fracao: 0.5 },
        { banco: 'C6 Bank', total: 50, quantidade: 1, fracao: 0.25 },
      ],
      bancosPagos: ['C6 Bank'],
      manuais: [
        { id: 'm1', descricao: 'Diarista', valor: 30, categoria: 'Serviços', origem: 'manual', pago: true },
        { id: 'm2', descricao: 'Feira', valor: 20, categoria: 'Mercado', origem: 'manual' },
      ],
      fixas: [
        { id: 'fixa-r1', descricao: 'Aluguel', valor: 1000, categoria: 'Casa/Moradia', origem: 'fixa' },
        { id: 'fixa-r2', descricao: 'Internet', valor: 90, categoria: 'Casa/Moradia', origem: 'fixa' },
      ],
      fixasPagas: new Set(['r1']),
    });
    assert.deepEqual(r, { itens: 6, emAberto: 3, valor: 210 });
  });

  test('sem nada para pagar', () => {
    const r = faltaPagar({ bancos: [], bancosPagos: [], manuais: [], fixas: [], fixasPagas: new Set() });
    assert.deepEqual(r, { itens: 0, emAberto: 0, valor: 0 });
  });
});
