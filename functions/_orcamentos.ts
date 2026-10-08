import { z } from 'zod';

import { CATEGORIAS } from '../src/types';
import type { Categoria } from '../src/types';
import type { BancoD1 } from './_d1';
import { deCentavos, paraCentavos } from './_faturas';

/**
 * Orçamento por categoria. A meta é uma regra com início (`inicioMes`): a do mês M é a linha
 * de maior `inicioMes` <= M daquela categoria. Linha com valor 0 = "sem meta daqui em diante".
 * O SQL fica aqui (e não na rota) para testar com o D1 de teste.
 */

const mesSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export function mesDeOrcamentoValido(texto: unknown): texto is string {
  return typeof texto === 'string' && mesSchema.safeParse(texto).success;
}

/** `valor: null` tira a meta a partir do mês; senão é a nova meta, em reais. */
export const orcamentoEntradaSchema = z.object({
  categoria: z.enum(CATEGORIAS),
  mes: mesSchema,
  valor: z.number().finite().gt(0).max(1e9).nullable(),
});

export type MetasDoMes = Partial<Record<Categoria, number>>;

const CATEGORIAS_VALIDAS = new Set<string>(CATEGORIAS);

/** Metas (em reais) que valem no mês: a mais recente de cada categoria, ignorando as removidas. */
export async function metasDoMes(
  db: BancoD1,
  userId: string,
  mes: string
): Promise<MetasDoMes> {
  const { results } = await db
    .prepare(
      `SELECT "categoria","valorCentavos" FROM "orcamentoCategoria"
        WHERE "userId" = ? AND "inicioMes" <= ? ORDER BY "inicioMes" ASC`
    )
    .bind(userId, mes)
    .all<{ categoria: string; valorCentavos: number }>();

  // Em ordem de início, a última linha de cada categoria sobrescreve as anteriores.
  const vigentes = new Map<Categoria, number>();
  for (const linha of results) {
    if (CATEGORIAS_VALIDAS.has(linha.categoria))
      vigentes.set(linha.categoria as Categoria, linha.valorCentavos);
  }
  const metas: MetasDoMes = {};
  for (const [categoria, centavos] of vigentes) {
    if (centavos > 0) metas[categoria] = deCentavos(centavos);
  }
  return metas;
}

/** Define (ou remove, com `valor: null`) a meta da categoria a partir do mês. */
export async function definirMeta(
  db: BancoD1,
  userId: string,
  entrada: z.infer<typeof orcamentoEntradaSchema>
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO "orcamentoCategoria" ("id","userId","categoria","valorCentavos","inicioMes","criadoEm")
       VALUES (?,?,?,?,?,?)
       ON CONFLICT ("userId","categoria","inicioMes") DO UPDATE SET "valorCentavos" = excluded."valorCentavos"`
    )
    .bind(
      crypto.randomUUID(),
      userId,
      entrada.categoria,
      entrada.valor === null ? 0 : paraCentavos(entrada.valor),
      entrada.mes,
      new Date().toISOString()
    )
    .run();
}
