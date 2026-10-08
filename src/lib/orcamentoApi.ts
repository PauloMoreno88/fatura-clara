import { z } from 'zod';

import { categoriaSchema } from './schema';
import { chamarApi } from './historico';
import type { MetasDoMes } from './orcamento';
import type { Categoria } from '../types';

/** Cliente das metas por categoria (só para quem está logado). */

const respostaSchema = z.object({ metas: z.partialRecord(categoriaSchema, z.number()) });

function ler(json: unknown): MetasDoMes {
  const validado = respostaSchema.safeParse(json);
  if (!validado.success) throw new Error('resposta fora do schema');
  return validado.data.metas;
}

/** Metas que valem no mês ("2026-09"). */
export async function listarMetas(mes: string): Promise<MetasDoMes> {
  return ler(await chamarApi(`/api/orcamentos?mes=${encodeURIComponent(mes)}`));
}

/** Define a meta da categoria do mês em diante; `valor: null` a remove a partir dele. */
export async function definirMetaApi(
  categoria: Categoria,
  mes: string,
  valor: number | null
): Promise<MetasDoMes> {
  return ler(
    await chamarApi('/api/orcamentos', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categoria, mes, valor }),
    })
  );
}
