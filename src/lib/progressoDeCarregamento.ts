/**
 * Progresso exibido na tela de processamento. Função pura, para testar a
 * animação sem navegador.
 *
 * Regras:
 *  - nunca anda para trás;
 *  - enquanto o relatório é gerado, avança devagar dentro da etapa real, sem
 *    nunca estacionar, e sem passar do teto da etapa;
 *  - quando o relatório fica pronto, corre até 100% sem parar antes.
 */

/** Onde cada etapa começa e até onde ela "se arrasta" enquanto espera. */
export const INICIO_DA_ETAPA = [0.06, 0.4, 0.72];
export const TETO_DA_ETAPA = [0.34, 0.66, 0.94];

/** Limites que decidem qual etapa aparece como atual (coerentes com os tetos acima). */
export const LIMITE_ETAPA_1 = 0.35;
export const LIMITE_ETAPA_2 = 0.7;

export interface EntradaProgresso {
  /** Progresso atual, de 0 a 1. */
  progresso: number;
  /** Segundos desde o quadro anterior. */
  dt: number;
  /** O relatório já está pronto. */
  concluido: boolean;
  /** Etapa real do pipeline (0, 1 ou 2). */
  etapa: number;
  /** Milissegundos desde que a etapa real começou. */
  msNaEtapa: number;
}

export function proximoProgresso({ progresso: p, dt, concluido, etapa, msNaEtapa }: EntradaProgresso): number {
  if (concluido) {
    // Corre até o fim, mais rápido de longe e com piso para nunca arrastar no final.
    const velocidade = Math.max(0.55, (1 - p) * 2.2);
    return Math.min(1, p + velocidade * dt);
  }

  const e = Math.max(0, Math.min(etapa, 2));
  const arrasto = 1 - Math.exp(-msNaEtapa / 3500);
  const alvo = INICIO_DA_ETAPA[e] + (TETO_DA_ETAPA[e] - INICIO_DA_ETAPA[e]) * arrasto;
  if (p >= alvo) return p;
  const velocidade = Math.max(0.04, (alvo - p) * 2.5);
  return Math.min(alvo, p + velocidade * dt);
}

/** Qual etapa mostrar como atual, a partir da barra (e não da etapa real). */
export function etapaExibida(progresso: number, pronto: boolean, totalDeEtapas: number): number {
  if (pronto) return totalDeEtapas;
  return progresso < LIMITE_ETAPA_1 ? 0 : progresso < LIMITE_ETAPA_2 ? 1 : 2;
}
