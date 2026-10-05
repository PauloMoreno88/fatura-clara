import { agruparPorMes, type LinhaPorCategoria } from '../_comparacao';
import { obterUsuarioId, responderJson } from '../_sessao';
import type { EnvAuth } from '../_auth';

/**
 * GET /api/comparacao → totais por mês e por categoria de tudo que o usuário
 * salvou (até os 24 meses mais recentes). Uma consulta agregada só.
 */
export const onRequestGet = async ({
  request,
  env,
}: {
  request: Request;
  env: EnvAuth;
}): Promise<Response> => {
  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB) return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  const { results } = await env.DB.prepare(
    `SELECT f."mesRef" AS mesRef, t."categoria" AS categoria, SUM(t."valorCentavos") AS centavos
       FROM "fatura" f
       JOIN "transacao" t ON t."faturaId" = f."id" AND t."userId" = f."userId"
      WHERE f."userId" = ?
      GROUP BY f."mesRef", t."categoria"`
  )
    .bind(usuarioId)
    .all<LinhaPorCategoria>();

  return responderJson(200, { meses: agruparPorMes(results) });
};
