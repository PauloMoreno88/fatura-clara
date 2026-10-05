import type { Categoria } from '../types';

/**
 * Comparação entre meses: lógica pura, sem I/O. A tela só desenha o resultado.
 */

export interface MesAgregado {
  /** "2026-09" */
  competencia: string;
  total: number;
  porCategoria: Partial<Record<Categoria, number>>;
}

export interface MudancaCategoria {
  categoria: Categoria;
  de: number;
  para: number;
  /** para − de. Positivo = gastou mais. */
  delta: number;
  /** delta / |de|; `null` quando o mês de origem não tinha gasto nessa categoria. */
  fracao: number | null;
}

export interface Variacao {
  de: MesAgregado;
  para: MesAgregado;
  delta: number;
  fracao: number | null;
  /** Ordenadas pela maior mudança em valor absoluto. */
  categorias: MudancaCategoria[];
}

function fracaoDe(delta: number, base: number): number | null {
  return base === 0 ? null : delta / Math.abs(base);
}

export function compararMeses(de: MesAgregado, para: MesAgregado): Variacao {
  const nomes = new Set([
    ...(Object.keys(de.porCategoria) as Categoria[]),
    ...(Object.keys(para.porCategoria) as Categoria[]),
  ]);

  const categorias: MudancaCategoria[] = [];
  for (const categoria of nomes) {
    const valorDe = de.porCategoria[categoria] ?? 0;
    const valorPara = para.porCategoria[categoria] ?? 0;
    const delta = valorPara - valorDe;
    if (delta === 0) continue;
    categorias.push({
      categoria,
      de: valorDe,
      para: valorPara,
      delta,
      fracao: fracaoDe(delta, valorDe),
    });
  }
  categorias.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  const delta = para.total - de.total;
  return { de, para, delta, fracao: fracaoDe(delta, de.total), categorias };
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "2026-07" → "jul/26"; devolve o texto original se não for AAAA-MM. */
export function rotuloMesCurto(competencia: string): string {
  const [ano, mes] = competencia.split('-');
  const indice = Number(mes) - 1;
  if (!ano || ano.length !== 4 || !(indice >= 0 && indice <= 11)) return competencia;
  return `${MESES_CURTOS[indice]}/${ano.slice(2)}`;
}
