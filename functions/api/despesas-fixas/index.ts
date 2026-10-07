import { despesaFixaEntradaSchema, MAX_DESPESAS_FIXAS } from '../../_despesasFixas';
import { recalcularPagamentos } from '../../_pagamentos';
import { deCentavos, paraCentavos } from '../../_faturas';
import { obterUsuarioId, origemPermitida, responderJson } from '../../_sessao';
import type { EnvAuth } from '../../_auth';

/**
 *   GET  /api/despesas-fixas → regras do usuário
 *   POST /api/despesas-fixas → cria uma regra
 */

interface Contexto {
  request: Request;
  env: EnvAuth;
}

interface Linha {
  id: string;
  descricao: string;
  valorCentavos: number;
  categoria: string;
  inicioMes: string;
  fimMes: string | null;
}

function paraResposta(l: Linha) {
  return {
    id: l.id,
    descricao: l.descricao,
    valor: deCentavos(l.valorCentavos),
    categoria: l.categoria,
    inicioMes: l.inicioMes,
    fimMes: l.fimMes,
  };
}

export const onRequestGet = async ({ request, env }: Contexto): Promise<Response> => {
  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB) return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  const { results } = await env.DB.prepare(
    `SELECT "id","descricao","valorCentavos","categoria","inicioMes","fimMes"
       FROM "despesaFixa" WHERE "userId" = ? ORDER BY "inicioMes" DESC, "criadoEm" DESC`
  )
    .bind(usuarioId)
    .all<Linha>();

  return responderJson(200, { despesas: results.map(paraResposta) });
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

  const validado = despesaFixaEntradaSchema.safeParse(corpo);
  if (!validado.success) return responderJson(400, { erro: 'entrada-invalida' });
  const d = validado.data;

  const contagem = await env.DB.prepare(`SELECT COUNT(*) AS total FROM "despesaFixa" WHERE "userId" = ?`)
    .bind(usuarioId)
    .first<{ total: number }>();
  if ((contagem?.total ?? 0) >= MAX_DESPESAS_FIXAS) return responderJson(409, { erro: 'limite-atingido' });

  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO "despesaFixa" ("id","userId","descricao","valorCentavos","categoria","inicioMes","fimMes","criadoEm")
     VALUES (?,?,?,?,?,?,?,?)`
  )
    .bind(id, usuarioId, d.descricao, paraCentavos(d.valor), d.categoria, d.inicioMes, d.fimMes, new Date().toISOString())
    .run();

  await recalcularPagamentos(env.DB, usuarioId);
  return responderJson(201, {
    despesa: paraResposta({
      id,
      descricao: d.descricao,
      valorCentavos: paraCentavos(d.valor),
      categoria: d.categoria,
      inicioMes: d.inicioMes,
      fimMes: d.fimMes,
    }),
  });
};
