import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  mediaMovel,
  somarFixasAosMesesAnuais,
  totaisPorGrupo,
  resumirPeriodo,
} from '../src/lib/visaoAnual.ts';
import { agruparVisaoAnual } from '../functions/_visaoAnual.ts';

describe('mediaMovel', () => {
  test('média de 3 meses, sem valor antes de a janela encher', () => {
    assert.deepEqual(mediaMovel([100, 200, 300, 600]), [null, null, 200, 1100 / 3]);
  });
  test('menos valores que a janela: tudo sem média', () => {
    assert.deepEqual(mediaMovel([10, 20]), [null, null]);
    assert.deepEqual(mediaMovel([]), []);
  });
});

describe('somarFixasAosMesesAnuais', () => {
  const meses = [
    { competencia: '2026-08', total: 100, porBanco: { Nubank: 100 }, porPessoa: { Você: 100 } },
    { competencia: '2026-09', total: 50, porBanco: { Nubank: 50 }, porPessoa: { Você: 50 } },
  ];
  const regra = {
    id: 'a',
    descricao: 'Aluguel',
    valor: 30,
    categoria: 'Casa/Moradia',
    inicioMes: '2026-09',
    fimMes: null,
  };

  test('soma só nos meses em que a regra vale, em "Manuais e fixas" e "Você"', () => {
    const [ago, set] = somarFixasAosMesesAnuais(meses, [regra]);
    assert.equal(ago.total, 100);
    assert.equal(set.total, 80);
    assert.deepEqual(set.porBanco, { Nubank: 50, 'Manuais e fixas': 30 });
    assert.deepEqual(set.porPessoa, { Você: 80 });
  });
});

describe('totaisPorGrupo e resumirPeriodo', () => {
  const meses = [
    { competencia: '2026-08', total: 100, porBanco: { A: 100 }, porPessoa: { Você: 60, Ana: 40 } },
    { competencia: '2026-09', total: 200, porBanco: { A: 50, B: 170 }, porPessoa: { Você: 200 } },
  ];
  test('por banco, do maior para o menor, com zero nos meses sem gasto', () => {
    assert.deepEqual(totaisPorGrupo(meses, 'porBanco'), [
      { nome: 'A', total: 150, porMes: [100, 50] },
      { nome: 'B', total: 170, porMes: [0, 170] },
    ].sort((a, b) => b.total - a.total));
  });
  test('por pessoa', () => {
    const [voce, ana] = totaisPorGrupo(meses, 'porPessoa');
    assert.equal(voce.nome, 'Você');
    assert.equal(voce.total, 260);
    assert.deepEqual(ana.porMes, [40, 0]);
  });
  test('total e média mensal', () => {
    assert.deepEqual(resumirPeriodo(meses), { total: 300, mediaMensal: 150 });
    assert.deepEqual(resumirPeriodo([]), { total: 0, mediaMensal: 0 });
  });
});

describe('agruparVisaoAnual (servidor)', () => {
  test('agrupa por mês, banco e pessoa, em reais; sem cobrarDe = Você', () => {
    const meses = agruparVisaoAnual([
      { mesRef: '2026-09', banco: 'Nubank', origem: 'fatura', cobrarDe: null, centavos: 1000 },
      { mesRef: '2026-09', banco: 'Nubank', origem: 'fatura', cobrarDe: 'Ana', centavos: 550 },
      { mesRef: '2026-09', banco: null, origem: 'manual', cobrarDe: null, centavos: 200 },
      { mesRef: '2026-09', banco: null, origem: 'fatura', cobrarDe: '  ', centavos: 100 },
      { mesRef: '2026-08', banco: 'C6 Bank', origem: 'fatura', cobrarDe: null, centavos: 300 },
    ]);
    assert.deepEqual(
      meses.map((m) => m.competencia),
      ['2026-08', '2026-09']
    );
    assert.equal(meses[1].total, 18.5);
    assert.deepEqual(meses[1].porBanco, { Nubank: 15.5, 'Manuais e fixas': 2, 'Banco não informado': 1 });
    assert.deepEqual(meses[1].porPessoa, { Você: 13, Ana: 5.5 });
  });

  test('limita aos 12 meses mais recentes', () => {
    const linhas = Array.from({ length: 15 }, (_, i) => ({
      mesRef: `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`,
      banco: 'Nubank',
      origem: 'fatura',
      cobrarDe: null,
      centavos: 100,
    }));
    const meses = agruparVisaoAnual(linhas);
    assert.equal(meses.length, 12);
    assert.equal(meses.at(-1).competencia, '2026-03');
  });
});
