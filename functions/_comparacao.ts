import { CATEGORIAS } from '../src/types';
import type { Categoria } from '../src/types';
import { deCentavos } from './_faturas';

/**
 * Agrupa as linhas (mês, categoria, soma em centavos) do banco em um objeto
 * por mês. Lógica pura: o SQL fica na rota, o formato aqui — para testar sem D1.
 */

export interface LinhaPorCategoria {
  mesRef: string;
  categoria: string;
  centavos: number;
}

export interface MesAgregadoApi {
  competencia: string;
  total: number;
  porCategoria: Partial<Record<Categoria, number>>;
}

const CATEGORIAS_VALIDAS = new Set<string>(CATEGORIAS);

/** Quantos meses mais recentes a comparação devolve. */
export const MAX_MESES_COMPARACAO = 24;

export function agruparPorMes(linhas: LinhaPorCategoria[]): MesAgregadoApi[] {
  const centavosPorMes = new Map<string, { total: number; porCategoria: Map<Categoria, number> }>();

  for (const linha of linhas) {
    // Categoria desconhecida (dado antigo, por exemplo) cai em "Outros", nunca some do total.
    const categoria = (CATEGORIAS_VALIDAS.has(linha.categoria) ? linha.categoria : 'Outros') as Categoria;
    const mes = centavosPorMes.get(linha.mesRef) ?? { total: 0, porCategoria: new Map() };
    mes.total += linha.centavos;
    mes.porCategoria.set(categoria, (mes.porCategoria.get(categoria) ?? 0) + linha.centavos);
    centavosPorMes.set(linha.mesRef, mes);
  }

  return [...centavosPorMes.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-MAX_MESES_COMPARACAO)
    .map(([competencia, mes]) => ({
      competencia,
      total: deCentavos(mes.total),
      porCategoria: Object.fromEntries(
        [...mes.porCategoria.entries()].map(([categoria, centavos]) => [categoria, deCentavos(centavos)])
      ) as Partial<Record<Categoria, number>>,
    }));
}
