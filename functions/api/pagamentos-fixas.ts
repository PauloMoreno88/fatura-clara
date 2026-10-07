import { mesDePagamentoValido, pagamentoFixaSchema } from '../_despesasFixas';
import { recalcularPagamentos } from '../_pagamentos';
import { obterUsuarioId, origemPermitida, responderJson } from '../_sessao';
import type { EnvAuth } from '../_auth';

/**
 * Controle de pagamento das despesas fixas, mês a mês.
 *
 *   GET /api/pagamentos-fixas?mes=2026-09 → { pagas: [id, ...] } das despesas pagas no mês
 *   PUT /api/pagamentos-fixas             → { despesaId, mes, pago } marca ou desmarca
 *
 * Toda consulta filtra por `userId` da sessão; o PUT só vale para despesa da própria pessoa.
 */

interface Contexto {
  request: Request;
  env: EnvAuth;
}

export const onRequestGet = async ({ request, env }: Contexto): Promise<Response> => {
  const mes = new URL(request.url).searchParams.get('mes');
  if (!mesDePagamentoValido(mes)) return responderJson(400, { erro: 'mes-invalido' });

  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB)
    return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  const { results } = await env.DB.prepare(
    `SELECT "despesaId" FROM "despesaFixaPaga" WHERE "userId" = ? AND "mesRef" = ?`
  )
    .bind(usuarioId, mes)
    .all<{ despesaId: string }>();

  return responderJson(200, { pagas: results.map((r) => r.despesaId) });
};

export const onRequestPut = async ({ request, env }: Contexto): Promise<Response> => {
  if (!origemPermitida(request, env))
    return responderJson(403, { erro: 'origem-nao-permitida' });

  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB)
    return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return responderJson(400, { erro: 'json-invalido' });
  }
  const validado = pagamentoFixaSchema.safeParse(corpo);
  if (!validado.success) return responderJson(400, { erro: 'entrada-invalida' });
  const { despesaId, mes, pago } = validado.data;

  const db = env.DB;
  const dona = await db
    .prepare(`SELECT "id" FROM "despesaFixa" WHERE "id" = ? AND "userId" = ?`)
    .bind(despesaId, usuarioId)
    .first();
  if (!dona) return responderJson(404, { erro: 'nao-encontrada' });

  if (pago) {
    await db
      .prepare(
        `INSERT OR REPLACE INTO "despesaFixaPaga" ("despesaId","userId","mesRef","pagoEm") VALUES (?,?,?,?)`
      )
      .bind(despesaId, usuarioId, mes, new Date().toISOString())
      .run();
  } else {
    await db
      .prepare(
        `DELETE FROM "despesaFixaPaga" WHERE "despesaId" = ? AND "userId" = ? AND "mesRef" = ?`
      )
      .bind(despesaId, usuarioId, mes)
      .run();
  }

  await recalcularPagamentos(db, usuarioId);
  return responderJson(200, { ok: true });
};
