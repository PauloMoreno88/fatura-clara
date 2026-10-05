import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  etapaExibida,
  LIMITE_ETAPA_1,
  LIMITE_ETAPA_2,
  proximoProgresso,
  TETO_DA_ETAPA,
} from '../src/lib/progressoDeCarregamento.ts';

const DT = 1 / 60;

/** Roda a animação quadro a quadro. `situacao(t)` diz etapa/concluido no instante t (segundos). */
function simular(duracaoSegundos, situacao) {
  let p = 0;
  const historico = [];
  let inicioDaEtapa = 0;
  let etapaAnterior = 0;
  for (let i = 0; i < duracaoSegundos * 60; i++) {
    const t = i * DT;
    const { etapa, concluido } = situacao(t);
    if (etapa !== etapaAnterior) {
      inicioDaEtapa = t;
      etapaAnterior = etapa;
    }
    p = proximoProgresso({ progresso: p, dt: DT, concluido, etapa, msNaEtapa: (t - inicioDaEtapa) * 1000 });
    historico.push({ t, p });
  }
  return historico;
}

describe('o defeito original: leitura termina antes da animação', () => {
  test('relatório pronto em 0,3 s: a barra ainda chega a 100% em poucos segundos', () => {
    // Etapas passam voando (0 → 1 → 2 → pronto em 0,3 s), como acontece sem chamada ao servidor.
    const h = simular(5, (t) => ({ etapa: t < 0.1 ? 0 : t < 0.2 ? 1 : 2, concluido: t >= 0.3 }));
    const chegouEm = h.find((x) => x.p >= 1);
    assert.ok(chegouEm, 'a barra nunca chegou a 100%');
    assert.ok(chegouEm.t < 2.5, `demorou demais: ${chegouEm.t.toFixed(2)} s`);
  });

  test('mesmo com a leitura instantânea, a pessoa vê a barra por um tempo mínimo (sem piscar)', () => {
    const h = simular(5, () => ({ etapa: 2, concluido: true }));
    const chegouEm = h.find((x) => x.p >= 1);
    assert.ok(chegouEm.t > 0.6, `rápido demais para acompanhar: ${chegouEm.t.toFixed(2)} s`);
  });
});

describe('enquanto o relatório ainda está sendo gerado', () => {
  test('nunca anda para trás', () => {
    const h = simular(20, (t) => ({ etapa: t < 6 ? 0 : t < 12 ? 1 : 2, concluido: false }));
    for (let i = 1; i < h.length; i++) assert.ok(h[i].p >= h[i - 1].p, `recuou em t=${h[i].t}`);
  });

  test('não passa do teto da etapa real', () => {
    for (const etapa of [0, 1, 2]) {
      const h = simular(60, () => ({ etapa, concluido: false }));
      assert.ok(h.at(-1).p <= TETO_DA_ETAPA[etapa] + 1e-9, `etapa ${etapa} passou do teto`);
    }
  });

  test('nunca estaciona: continua avançando ao longo de 15 s de espera', () => {
    const h = simular(15, () => ({ etapa: 0, concluido: false }));
    const em10 = h.find((x) => x.t >= 10).p;
    const em15 = h.at(-1).p;
    assert.ok(em15 > em10, 'ficou parada entre 10 s e 15 s');
  });

  test('uma etapa lenta (chamada ao servidor) não faz a barra chegar a 100% sozinha', () => {
    const h = simular(120, () => ({ etapa: 1, concluido: false }));
    assert.ok(h.at(-1).p < 1);
  });
});

describe('ao concluir, corre até o fim vindo de qualquer ponto', () => {
  for (const [rotulo, etapa] of [['etapa 0', 0], ['etapa 1', 1], ['etapa 2', 2]]) {
    test(`vindo da ${rotulo} em andamento`, () => {
      const h = simular(30, (t) => ({ etapa, concluido: t >= 8 }));
      const chegou = h.find((x) => x.p >= 1);
      assert.ok(chegou, 'nunca chegou a 100%');
      assert.ok(chegou.t - 8 < 2.5, `levou ${(chegou.t - 8).toFixed(2)} s depois de concluir`);
    });
  }

  test('nunca passa de 100%', () => {
    const h = simular(10, () => ({ etapa: 2, concluido: true }));
    assert.ok(h.every((x) => x.p <= 1));
  });
});

describe('etapa exibida acompanha a barra', () => {
  test('troca nos limites e termina em "pronto"', () => {
    assert.equal(etapaExibida(0, false, 3), 0);
    assert.equal(etapaExibida(LIMITE_ETAPA_1 - 0.01, false, 3), 0);
    assert.equal(etapaExibida(LIMITE_ETAPA_1, false, 3), 1);
    assert.equal(etapaExibida(LIMITE_ETAPA_2, false, 3), 2);
    assert.equal(etapaExibida(1, true, 3), 3);
  });

  test('o teto de cada etapa real cabe dentro da etapa exibida correspondente', () => {
    // Etapa real 0 nunca faz a tela mostrar a etapa 1, e a 1 nunca mostra a 2.
    assert.equal(etapaExibida(TETO_DA_ETAPA[0], false, 3), 0);
    assert.equal(etapaExibida(TETO_DA_ETAPA[1], false, 3), 1);
  });
});
