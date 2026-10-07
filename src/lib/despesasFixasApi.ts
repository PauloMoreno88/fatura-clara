import { z } from 'zod';

import { categoriaSchema } from './schema';
import { chamarApi } from './historico';
import type { DespesaFixa } from './despesasFixas';

/** Cliente das despesas fixas (só para quem está logado). */

const despesaSchema = z.object({
  id: z.string(),
  descricao: z.string(),
  valor: z.number(),
  categoria: categoriaSchema,
  inicioMes: z.string(),
  fimMes: z.string().nullable(),
});

const URL_BASE = '/api/despesas-fixas';

export async function listarDespesasFixas(): Promise<DespesaFixa[]> {
  const validado = z.object({ despesas: z.array(despesaSchema) }).safeParse(await chamarApi(URL_BASE));
  if (!validado.success) throw new Error('resposta fora do schema');
  return validado.data.despesas;
}

export type NovaDespesaFixa = Omit<DespesaFixa, 'id' | 'fimMes'> & { fimMes?: string | null };

export async function criarDespesaFixa(nova: NovaDespesaFixa): Promise<DespesaFixa> {
  const validado = z
    .object({ despesa: despesaSchema })
    .safeParse(
      await chamarApi(URL_BASE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...nova, fimMes: nova.fimMes ?? null }),
      })
    );
  if (!validado.success) throw new Error('resposta fora do schema');
  return validado.data.despesa;
}

/** Define o último mês em que a despesa vale (`null` reabre, sem fim). */
export async function encerrarDespesaFixa(id: string, fimMes: string | null): Promise<void> {
  await chamarApi(`${URL_BASE}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fimMes }),
  });
}

export async function apagarDespesaFixa(id: string): Promise<void> {
  await chamarApi(`${URL_BASE}/${id}`, { method: 'DELETE' });
}

/** Ids das despesas fixas já pagas no mês ("2026-09"). */
export async function listarFixasPagas(mes: string): Promise<string[]> {
  const validado = z
    .object({ pagas: z.array(z.string()) })
    .safeParse(await chamarApi(`/api/pagamentos-fixas?mes=${encodeURIComponent(mes)}`));
  if (!validado.success) throw new Error('resposta fora do schema');
  return validado.data.pagas;
}

export async function marcarFixaPaga(despesaId: string, mes: string, pago: boolean): Promise<void> {
  await chamarApi('/api/pagamentos-fixas', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ despesaId, mes, pago }),
  });
}
