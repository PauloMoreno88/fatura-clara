import { MODELO_PADRAO } from '../../../_categorizacao';
import { mesValido } from '../../../_faturas';
import {
  devolverGeracao,
  diaDeHoje,
  gerarResumo,
  lerAgregados,
  reservarGeracao,
} from '../../../_resumo';
import { obterUsuarioId, origemPermitida, responderJson } from '../../../_sessao';
import type { EnvAuth } from '../../../_auth';

/**
 * POST /api/faturas/2026-09/resumo → gera (ou gera de novo) o resumo em texto do mês salvo.
 *
 * Os agregados que vão ao Gemini são calculados aqui, a partir do D1 e do `userId` da sessão;
 * o corpo da requisição é ignorado. Há um limite diário de gerações por pessoa.
 */

interface Env extends EnvAuth {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

export const onRequestPost = async ({
  request,
  env,
  params,
}: {
  request: Request;
  env: Env;
  params: { mes?: string | string[] };
}): Promise<Response> => {
  if (!origemPermitida(request, env)) return responderJson(403, { erro: 'origem-nao-permitida' });

  const bruto = Array.isArray(params.mes) ? params.mes[0] : params.mes;
  if (!bruto || !mesValido(bruto)) return responderJson(400, { erro: 'mes-invalido' });
  const mes = bruto;

  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB || !env.GEMINI_API_KEY) {
    return responderJson(500, { erro: 'config-ausente' });
  }
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  const db = env.DB;
  const agregados = await lerAgregados(db, usuarioId, mes);
  if (!agregados) return responderJson(404, { erro: 'nao-encontrada' });

  const dia = diaDeHoje();
  if (!(await reservarGeracao(db, usuarioId, dia))) {
    return responderJson(429, { erro: 'limite-diario' });
  }

  let resumo: string;
  try {
    resumo = await gerarResumo(agregados, env.GEMINI_API_KEY, env.GEMINI_MODEL ?? MODELO_PADRAO);
  } catch (erro) {
    // Só o motivo, nunca o conteúdo. Falha da IA não gasta o limite do dia.
    console.error('falha ao gerar resumo:', erro instanceof Error ? erro.name : 'desconhecido');
    await devolverGeracao(db, usuarioId, dia).catch(() => undefined);
    return responderJson(502, { erro: 'llm-indisponivel' });
  }

  const geradoEm = new Date().toISOString();
  try {
    await db
      .prepare(`UPDATE "fatura" SET "resumo" = ?, "resumoGeradoEm" = ? WHERE "userId" = ? AND "mesRef" = ?`)
      .bind(resumo, geradoEm, usuarioId, mes)
      .run();
  } catch (erro) {
    console.error('falha ao guardar resumo:', erro instanceof Error ? erro.name : 'desconhecido');
    return responderJson(500, { erro: 'falha-ao-salvar' });
  }

  return responderJson(200, { resumo, resumoGeradoEm: geradoEm });
};
