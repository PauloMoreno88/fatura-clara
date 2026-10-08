import { BANCO_AVULSO } from './cores';
import { fixasDoMes } from './despesasFixas';
import type { DespesaFixa } from './despesasFixas';

/**
 * Visão anual: média móvel, soma das despesas fixas e totais por banco e por pessoa.
 * Lógica pura, sem I/O. A tela só desenha o resultado.
 */

export interface MesAnual {
  /** "2026-09" */
  competencia: string;
  total: number;
  porBanco: Record<string, number>;
  porPessoa: Record<string, number>;
}

/** Nome de quem não tem `cobrarDe`: os gastos da própria pessoa. */
export const PESSOA_PROPRIA = 'Você';

/** A visão anual só abre com este mínimo de meses salvos. */
export const MIN_MESES_VISAO_ANUAL = 3;
export const JANELA_MEDIA_MOVEL = 3;

/**
 * Média móvel: a média dos `janela` valores terminando em cada posição. Antes de a janela
 * encher fica `null` (sem média), em vez de uma média de menos meses que enganaria no gráfico.
 */
export function mediaMovel(valores: number[], janela = JANELA_MEDIA_MOVEL): (number | null)[] {
  return valores.map((_, i) => {
    if (i + 1 < janela) return null;
    let soma = 0;
    for (let j = i - janela + 1; j <= i; j++) soma += valores[j];
    return soma / janela;
  });
}

/**
 * Soma as despesas fixas de cada mês salvo (como em `somarFixasAosMeses`): entram no total, no
 * grupo "Manuais e fixas" e na pessoa "Você". Não cria mês que não tenha fatura salva.
 */
export function somarFixasAosMesesAnuais(meses: MesAnual[], regras: DespesaFixa[]): MesAnual[] {
  return meses.map((mes) => {
    const extra = fixasDoMes(regras, mes.competencia).reduce((soma, r) => soma + r.valor, 0);
    if (extra === 0) return mes;
    return {
      ...mes,
      total: mes.total + extra,
      porBanco: { ...mes.porBanco, [BANCO_AVULSO]: (mes.porBanco[BANCO_AVULSO] ?? 0) + extra },
      porPessoa: { ...mes.porPessoa, [PESSOA_PROPRIA]: (mes.porPessoa[PESSOA_PROPRIA] ?? 0) + extra },
    };
  });
}

export interface TotalDoGrupo {
  nome: string;
  /** Soma no período. */
  total: number;
  /** Um valor por mês, na ordem de `meses` (0 quando o grupo não gastou naquele mês). */
  porMes: number[];
}

/** Total no período e por mês de cada banco ou pessoa, do maior para o menor total. */
export function totaisPorGrupo(meses: MesAnual[], campo: 'porBanco' | 'porPessoa'): TotalDoGrupo[] {
  const nomes = new Set(meses.flatMap((m) => Object.keys(m[campo])));
  return [...nomes]
    .map((nome) => {
      const porMes = meses.map((m) => m[campo][nome] ?? 0);
      return { nome, total: porMes.reduce((soma, v) => soma + v, 0), porMes };
    })
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
}

export interface ResumoAnual {
  total: number;
  /** Média por mês salvo no período (0 sem meses). */
  mediaMensal: number;
}

export function resumirPeriodo(meses: MesAnual[]): ResumoAnual {
  const total = meses.reduce((soma, m) => soma + m.total, 0);
  return { total, mediaMensal: meses.length === 0 ? 0 : total / meses.length };
}
