import type { Categoria } from '../types';
import type { MesAgregado } from './comparacao';

/**
 * Orçamento por categoria e média dos meses anteriores: lógica pura, sem I/O.
 * A tela só desenha o resultado.
 */

export type MetasDoMes = Partial<Record<Categoria, number>>;
export type ValoresPorCategoria = Partial<Record<Categoria, number>>;

/** Quantos meses salvos antes do exibido são necessários para existir média. */
export const MESES_PARA_MEDIA = 3;

/** A partir de quanto da meta o gasto já é "perto". */
export const LIMITE_PERTO = 0.8;

export type EstadoDaMeta = 'dentro' | 'perto' | 'acima';

export interface SituacaoDaMeta {
  meta: number;
  gasto: number;
  /** gasto / meta (pode passar de 1). */
  fracao: number;
  /** meta − gasto; negativo quando passou. */
  restante: number;
  estado: EstadoDaMeta;
}

/** Dentro (< 80%), perto (de 80% a 100%) ou acima (> 100%). A meta precisa ser positiva. */
export function situacaoDaMeta(gasto: number, meta: number): SituacaoDaMeta {
  const fracao = gasto / meta;
  const estado: EstadoDaMeta =
    fracao > 1 ? 'acima' : fracao >= LIMITE_PERTO ? 'perto' : 'dentro';
  return { meta, gasto, fracao, restante: meta - gasto, estado };
}

/** Os meses salvos anteriores a `mes`, do mais recente para o mais antigo. */
function mesesAnteriores(meses: MesAgregado[], mes: string): MesAgregado[] {
  return meses
    .filter((m) => m.competencia < mes)
    .sort((a, b) => b.competencia.localeCompare(a.competencia));
}

/** Quantos meses salvos existem antes de `mes` (a tela diz quanto falta para a média). */
export function mesesSalvosAntes(meses: MesAgregado[], mes: string): number {
  return mesesAnteriores(meses, mes).length;
}

/**
 * Média simples do gasto por categoria nos 3 meses salvos imediatamente anteriores a `mes`
 * (mês sem gasto na categoria conta como 0). `null` enquanto há menos de 3 meses salvos antes:
 * o 4º mês é o primeiro a ter média.
 */
export function mediaDosTresMesesAnteriores(
  meses: MesAgregado[],
  mes: string
): ValoresPorCategoria | null {
  const base = mesesAnteriores(meses, mes).slice(0, MESES_PARA_MEDIA);
  if (base.length < MESES_PARA_MEDIA) return null;

  const somas = new Map<Categoria, number>();
  for (const m of base) {
    for (const [categoria, valor] of Object.entries(m.porCategoria) as [
      Categoria,
      number,
    ][]) {
      somas.set(categoria, (somas.get(categoria) ?? 0) + valor);
    }
  }
  const medias: ValoresPorCategoria = {};
  for (const [categoria, soma] of somas) medias[categoria] = soma / MESES_PARA_MEDIA;
  return medias;
}

export type SentidoDaMedia = 'acima' | 'abaixo' | 'na-media';

export interface ComparacaoComMedia {
  media: number;
  /** gasto − média. */
  delta: number;
  /** delta / média; `null` quando a média é 0 (não há base para um percentual). */
  fracao: number | null;
  sentido: SentidoDaMedia;
}

/** Quanto o gasto do mês está acima ou abaixo da média. Diferença menor que 1% é "na média". */
export function compararComMedia(gasto: number, media: number): ComparacaoComMedia {
  const delta = gasto - media;
  const fracao = media === 0 ? null : delta / media;
  const quase = fracao !== null ? Math.abs(fracao) < 0.01 : delta === 0;
  const sentido: SentidoDaMedia = quase ? 'na-media' : delta > 0 ? 'acima' : 'abaixo';
  return { media, delta, fracao, sentido };
}

export interface ItemDoResumo {
  categoria: Categoria;
  gasto: number;
  meta?: SituacaoDaMeta;
  media?: ComparacaoComMedia;
}

/**
 * Junta, por categoria, o gasto do mês com a meta e a média. Entram as categorias com gasto
 * e as que têm meta; as que passaram da meta vêm primeiro, depois por gasto.
 */
export function montarResumo(
  gastoPorCategoria: ValoresPorCategoria,
  metas: MetasDoMes,
  medias: ValoresPorCategoria | null
): ItemDoResumo[] {
  const categorias = new Set<Categoria>([
    ...(Object.keys(metas) as Categoria[]),
    ...(Object.entries(gastoPorCategoria) as [Categoria, number][])
      .filter(([, v]) => v > 0)
      .map(([c]) => c),
  ]);

  const itens: ItemDoResumo[] = [];
  for (const categoria of categorias) {
    const gasto = gastoPorCategoria[categoria] ?? 0;
    const meta = metas[categoria];
    const media = medias ? (medias[categoria] ?? 0) : undefined;
    itens.push({
      categoria,
      gasto,
      meta: meta && meta > 0 ? situacaoDaMeta(gasto, meta) : undefined,
      // Sem gasto no mês e sem média, não há o que comparar.
      media:
        media !== undefined && (gasto > 0 || media > 0)
          ? compararComMedia(gasto, media)
          : undefined,
    });
  }

  const peso = (i: ItemDoResumo) => (i.meta?.estado === 'acima' ? 1 : 0);
  return itens.sort((a, b) => peso(b) - peso(a) || b.gasto - a.gasto);
}

export interface PlacarDoMes {
  acimaDaMeta: Categoria[];
  pertoDaMeta: Categoria[];
  /** Categorias acima da média, da maior alta (em R$) para a menor. */
  acimaDaMedia: { categoria: Categoria; fracao: number | null; delta: number }[];
  comMetas: number;
}

/** O que o Painel conta sobre o último mês salvo. */
export function placarDoMes(itens: ItemDoResumo[]): PlacarDoMes {
  return {
    acimaDaMeta: itens.filter((i) => i.meta?.estado === 'acima').map((i) => i.categoria),
    pertoDaMeta: itens.filter((i) => i.meta?.estado === 'perto').map((i) => i.categoria),
    acimaDaMedia: itens
      .filter((i) => i.media?.sentido === 'acima')
      .map((i) => ({
        categoria: i.categoria,
        fracao: i.media!.fracao,
        delta: i.media!.delta,
      }))
      .sort((a, b) => b.delta - a.delta),
    comMetas: itens.filter((i) => i.meta).length,
  };
}
