import type { MesAgregado } from './comparacao';
import type { Categoria, Transacao } from '../types';

/**
 * Despesas fixas: regras que valem em todo mês de `inicioMes` até `fimMes`.
 * Lógica pura, usada pelo relatório, pela comparação e pelo servidor.
 */

export interface DespesaFixa {
  id: string;
  descricao: string;
  /** Em reais. */
  valor: number;
  categoria: Categoria;
  /** "2026-09" */
  inicioMes: string;
  /** Último mês em que vale ("2026-12"); `null` = sem fim. */
  fimMes: string | null;
}

/**
 * A regra vale neste mês? Meses no formato AAAA-MM comparam certo como texto.
 * Os dois extremos são inclusivos.
 */
export function aplicaNoMes(regra: Pick<DespesaFixa, 'inicioMes' | 'fimMes'>, mes: string): boolean {
  return regra.inicioMes <= mes && (regra.fimMes === null || mes <= regra.fimMes);
}

export function fixasDoMes(regras: DespesaFixa[], mes: string): DespesaFixa[] {
  return regras.filter((r) => aplicaNoMes(r, mes));
}

export function totalDasFixas(regras: DespesaFixa[]): number {
  return regras.reduce((soma, r) => soma + r.valor, 0);
}

/** Resumo de um mês salvo, como o relatório mostra: os gastos salvos mais as fixas do mês. */
export interface ResumoDoMes {
  gastosDasFaturas: number;
  despesasFixas: number;
  despesasTotais: number;
  ganhos: number;
  /** Ganhos menos despesas. Ausente quando o mês não tem ganhos informados. */
  saldo?: number;
}

export function resumirMes(
  mes: { competencia: string; total: number; ganhos: number },
  regras: DespesaFixa[]
): ResumoDoMes {
  const despesasFixas = totalDasFixas(fixasDoMes(regras, mes.competencia));
  const despesasTotais = mes.total + despesasFixas;
  return {
    gastosDasFaturas: mes.total,
    despesasFixas,
    despesasTotais,
    ganhos: mes.ganhos,
    ...(mes.ganhos > 0 ? { saldo: mes.ganhos - despesasTotais } : {}),
  };
}

/** Id das transações geradas, para a tela distinguir de lançamentos reais. */
export const PREFIXO_ID_FIXA = 'fixa-';

/**
 * Transforma as regras do mês em transações para exibição. Elas existem só na
 * tela: nunca são salvas junto com a fatura (a comparação soma as regras à
 * parte, e salvar aqui contaria em dobro).
 */
export function comoTransacoes(regras: DespesaFixa[], mes: string): Transacao[] {
  return fixasDoMes(regras, mes).map((r) => ({
    id: `${PREFIXO_ID_FIXA}${r.id}`,
    descricao: r.descricao,
    valor: r.valor,
    categoria: r.categoria,
    origem: 'fixa',
  }));
}

/** Soma das regras do mês por categoria, para a comparação entre meses. */
export function fixasPorCategoria(
  regras: DespesaFixa[],
  mes: string
): Partial<Record<Categoria, number>> {
  const soma: Partial<Record<Categoria, number>> = {};
  for (const r of fixasDoMes(regras, mes)) {
    soma[r.categoria] = (soma[r.categoria] ?? 0) + r.valor;
  }
  return soma;
}

/** Mês seguinte a "AAAA-MM". */
export function mesSeguinte(mes: string): string {
  const [ano, m] = mes.split('-').map(Number);
  return m === 12 ? `${ano + 1}-01` : `${ano}-${String(m + 1).padStart(2, '0')}`;
}

/**
 * Soma as despesas fixas de cada mês aos totais vindos das faturas salvas.
 * Só mexe nos meses que já existem: um mês sem fatura salva não aparece só
 * por ter despesa fixa.
 */
export function somarFixasAosMeses(meses: MesAgregado[], regras: DespesaFixa[]): MesAgregado[] {
  return meses.map((mes) => {
    const fixas = fixasPorCategoria(regras, mes.competencia);
    const porCategoria = { ...mes.porCategoria };
    let extra = 0;
    for (const [categoria, valor] of Object.entries(fixas) as [Categoria, number][]) {
      porCategoria[categoria] = (porCategoria[categoria] ?? 0) + valor;
      extra += valor;
    }
    return { ...mes, total: mes.total + extra, porCategoria };
  });
}
