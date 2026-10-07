import { recalcularPagamentos } from '../../_pagamentos';
import { despesaFixaAtualizacaoSchema, idValido } from '../../_despesasFixas';
import { obterUsuarioId, origemPermitida, responderJson } from '../../_sessao';
import type { EnvAuth } from '../../_auth';

/**
 *   PATCH  /api/despesas-fixas/:id → encerra (ou reabre) a despesa: { fimMes }
 *   DELETE /api/despesas-fixas/:id → apaga a regra
 *
 * Toda consulta filtra por `userId` da sessão: um id de outra pessoa dá 404.
 */

interface Contexto {
  request: Request;
  env: EnvAuth;
  params: { id?: string | string[] };
}

function lerId(params: Contexto['params']): string | null {
  const bruto = Array.isArray(params.id) ? params.id[0] : params.id;
  return idValido(bruto) ? bruto : null;
}

export const onRequestPatch = async ({ request, env, params }: Contexto): Promise<Response> => {
  if (!origemPermitida(request, env)) return responderJson(403, { erro: 'origem-nao-permitida' });

  const id = lerId(params);
  if (!id) return responderJson(400, { erro: 'id-invalido' });

  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB) return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return responderJson(400, { erro: 'json-invalido' });
  }
  const validado = despesaFixaAtualizacaoSchema.safeParse(corpo);
  if (!validado.success) return responderJson(400, { erro: 'entrada-invalida' });
  const { fimMes } = validado.data;

  const atual = await env.DB.prepare(`SELECT "inicioMes" FROM "despesaFixa" WHERE "id" = ? AND "userId" = ?`)
    .bind(id, usuarioId)
    .first<{ inicioMes: string }>();
  if (!atual) return responderJson(404, { erro: 'nao-encontrada' });

  // Não dá para terminar antes de começar.
  if (fimMes !== null && fimMes < atual.inicioMes) return responderJson(400, { erro: 'fim-antes-do-inicio' });

  await env.DB.prepare(`UPDATE "despesaFixa" SET "fimMes" = ? WHERE "id" = ? AND "userId" = ?`)
    .bind(fimMes, id, usuarioId)
    .run();

  await recalcularPagamentos(env.DB, usuarioId);
  return responderJson(200, { ok: true });
};

export const onRequestDelete = async ({ request, env, params }: Contexto): Promise<Response> => {
  if (!origemPermitida(request, env)) return responderJson(403, { erro: 'origem-nao-permitida' });

  const id = lerId(params);
  if (!id) return responderJson(400, { erro: 'id-invalido' });

  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB) return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  await env.DB.batch([
    env.DB.prepare(`DELETE FROM "despesaFixaPaga" WHERE "despesaId" = ? AND "userId" = ?`).bind(id, usuarioId),
    env.DB.prepare(`DELETE FROM "despesaFixa" WHERE "id" = ? AND "userId" = ?`).bind(id, usuarioId),
  ]);
  await recalcularPagamentos(env.DB, usuarioId);
  return responderJson(200, { ok: true });
};
