import {
  definirMeta,
  mesDeOrcamentoValido,
  metasDoMes,
  orcamentoEntradaSchema,
} from '../_orcamentos';
import { obterUsuarioId, origemPermitida, responderJson } from '../_sessao';
import type { EnvAuth } from '../_auth';

/**
 * Metas de gasto por categoria, gravadas na hora (não dependem do "Salvar no histórico").
 *
 *   GET /api/orcamentos?mes=2026-09 → { metas: { Lazer: 500, ... } } as que valem naquele mês
 *   PUT /api/orcamentos             → { categoria, mes, valor } define a meta daquele mês em
 *                                     diante; `valor: null` remove a meta a partir dele
 *
 * Toda consulta filtra por `userId` da sessão.
 */

interface Contexto {
  request: Request;
  env: EnvAuth;
}

export const onRequestGet = async ({ request, env }: Contexto): Promise<Response> => {
  const mes = new URL(request.url).searchParams.get('mes');
  if (!mesDeOrcamentoValido(mes)) return responderJson(400, { erro: 'mes-invalido' });

  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB)
    return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  return responderJson(200, { metas: await metasDoMes(env.DB, usuarioId, mes) });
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
  const validado = orcamentoEntradaSchema.safeParse(corpo);
  if (!validado.success) return responderJson(400, { erro: 'entrada-invalida' });

  await definirMeta(env.DB, usuarioId, validado.data);
  return responderJson(200, {
    metas: await metasDoMes(env.DB, usuarioId, validado.data.mes),
  });
};
