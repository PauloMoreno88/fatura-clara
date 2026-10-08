import { agruparVisaoAnual, type LinhaVisaoAnual } from '../_visaoAnual';
import { obterUsuarioId, responderJson } from '../_sessao';
import type { EnvAuth } from '../_auth';

/**
 * GET /api/comparacao-anual → totais por mês × banco e mês × pessoa (`cobrarDe`) dos 12 meses
 * salvos mais recentes. Despesas fixas não vêm aqui: a tela as soma na exibição.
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
    `SELECT f."mesRef" AS mesRef, t."banco" AS banco, t."origem" AS origem,
            t."cobrarDe" AS cobrarDe, SUM(t."valorCentavos") AS centavos
       FROM "fatura" f
       JOIN "transacao" t ON t."faturaId" = f."id" AND t."userId" = f."userId"
      WHERE f."userId" = ?
      GROUP BY f."mesRef", t."banco", t."origem", t."cobrarDe"`
  )
    .bind(usuarioId)
    .all<LinhaVisaoAnual>();

  return responderJson(200, { meses: agruparVisaoAnual(results) });
};
