import { faturaEntradaSchema, deCentavos, somarGanhos } from '../../_faturas';
import type { ResumoFatura } from '../../_faturas';
import { recalcularPagamentos } from '../../_pagamentos';
import { substituirMes } from '../../_salvarFatura';
import { obterUsuarioId, origemPermitida, responderJson } from '../../_sessao';
import type { EnvAuth } from '../../_auth';

/**
 * Histórico de faturas do usuário logado.
 *
 *   GET  /api/faturas  → resumos dos meses salvos
 *   POST /api/faturas  → salva (ou substitui) o relatório de um mês
 *
 * Toda consulta é filtrada por `userId` vindo da sessão — nunca do corpo.
 */

interface Contexto {
  request: Request;
  env: EnvAuth;
}

export const onRequestGet = async ({ request, env }: Contexto): Promise<Response> => {
  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB) return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  const { results } = await env.DB.prepare(
    `SELECT f."mesRef", f."totalCentavos", f."ganhos", f."atualizadoEm", f."pagamentosTotal", f."pagamentosPagos", f."resumo",
            (SELECT COUNT(*) FROM "transacao" t WHERE t."faturaId" = f."id") AS quantidade
       FROM "fatura" f
      WHERE f."userId" = ?
      ORDER BY f."mesRef" DESC`
  )
    .bind(usuarioId)
    .all<{
      mesRef: string;
      totalCentavos: number;
      ganhos: string;
      atualizadoEm: string;
      pagamentosTotal: number;
      pagamentosPagos: number;
      resumo: string | null;
      quantidade: number;
    }>();

  const faturas: ResumoFatura[] = results.map((r) => ({
    competencia: r.mesRef,
    total: deCentavos(r.totalCentavos),
    ganhos: somarGanhos(r.ganhos),
    quantidade: r.quantidade,
    atualizadoEm: r.atualizadoEm,
    pagamentos: { total: r.pagamentosTotal, pagos: r.pagamentosPagos },
    ...(r.resumo ? { resumo: r.resumo } : {}),
  }));

  return responderJson(200, { faturas });
};

export const onRequestPost = async ({ request, env }: Contexto): Promise<Response> => {
  if (!origemPermitida(request, env)) return responderJson(403, { erro: 'origem-nao-permitida' });

  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB) return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return responderJson(400, { erro: 'json-invalido' });
  }

  const validado = faturaEntradaSchema.safeParse(corpo);
  if (!validado.success) return responderJson(400, { erro: 'entrada-invalida' });
  const { competencia } = validado.data;

  let anterior;
  try {
    anterior = await substituirMes(env.DB, usuarioId, validado.data);
  } catch (erro) {
    // O conteúdo da fatura nunca vai para o log; só o tipo da falha.
    console.error('falha ao salvar fatura:', erro instanceof Error ? erro.name : 'desconhecido');
    return responderJson(500, { erro: 'falha-ao-salvar' });
  }

  await recalcularPagamentos(env.DB, usuarioId);
  // Devolve o resumo que já existia: a tela pergunta se a pessoa quer gerar um novo.
  return responderJson(200, {
    competencia,
    ...(anterior?.resumo ? { resumo: anterior.resumo, resumoGeradoEm: anterior.resumoGeradoEm } : {}),
  });
};
