import type { Relatorio, Transacao } from '../types';

/**
 * Simulação de economia: a pessoa "oculta" gastos para ver quanto sobraria sem eles.
 * Tudo em memória; nada disso é salvo no histórico nem enviado ao servidor.
 */

/** Só gasto de verdade pode ser ocultado: estorno e valor negativo já são dinheiro que volta. */
export function podeOcultar(transacao: Transacao): boolean {
  return transacao.origem !== 'estorno' && transacao.valor > 0;
}

export interface ResultadoDaSimulacao {
  /** O relatório sem os gastos ocultos: é ele que alimenta totais e gráficos. */
  simulado: Relatorio;
  /** Quanto se deixaria de gastar. */
  economia: number;
  /** Quantos gastos estão ocultos (de fato presentes e ocultáveis). */
  quantidade: number;
}

export function aplicarOcultos(relatorio: Relatorio, ocultos: ReadonlySet<string>): ResultadoDaSimulacao {
  if (ocultos.size === 0) return { simulado: relatorio, economia: 0, quantidade: 0 };

  const retidas: Transacao[] = [];
  let economia = 0;
  let quantidade = 0;
  for (const t of relatorio.transacoes) {
    if (ocultos.has(t.id) && podeOcultar(t)) {
      economia += t.valor;
      quantidade += 1;
    } else {
      retidas.push(t);
    }
  }

  return {
    simulado: { ...relatorio, transacoes: retidas, totalGasto: relatorio.totalGasto - economia },
    economia,
    quantidade,
  };
}
