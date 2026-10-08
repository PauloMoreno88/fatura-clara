import { deCentavos, mesValido, moverFaturaSchema } from '../../_faturas';
import { mudarMesDaFatura } from '../../_mudarMes';
import { obterUsuarioId, origemPermitida, responderJson } from '../../_sessao';
import type { EnvAuth } from '../../_auth';

/**
 *   GET    /api/faturas/2026-09  → relatório completo do mês
 *   PATCH  /api/faturas/2026-09  → muda o mês do registro ({ novoMes, substituir })
 *   DELETE /api/faturas/2026-09  → apaga o mês
 */

interface Contexto {
  request: Request;
  env: EnvAuth;
  params: { mes?: string | string[] };
}

function lerMes(params: Contexto['params']): string | null {
  const bruto = Array.isArray(params.mes) ? params.mes[0] : params.mes;
  return bruto && mesValido(bruto) ? bruto : null;
}

export const onRequestGet = async ({ request, env, params }: Contexto): Promise<Response> => {
  const mes = lerMes(params);
  if (!mes) return responderJson(400, { erro: 'mes-invalido' });

  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB) return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  const fatura = await env.DB.prepare(
    `SELECT "id", "ganhos", "bancosPagos", "cobrancasRecebidas", "resumo", "resumoGeradoEm" FROM "fatura" WHERE "userId" = ? AND "mesRef" = ?`
  )
    .bind(usuarioId, mes)
    .first<{
      id: string;
      ganhos: string;
      bancosPagos: string;
      cobrancasRecebidas: string;
      resumo: string | null;
      resumoGeradoEm: string | null;
    }>();
  if (!fatura) return responderJson(404, { erro: 'nao-encontrada' });

  const { results } = await env.DB.prepare(
    `SELECT "id","descricao","valorCentavos","data","categoria","origem","banco","cobrarDe","parcelaAtual","parcelaTotal","pago"
       FROM "transacao" WHERE "faturaId" = ? AND "userId" = ?`
  )
    .bind(fatura.id, usuarioId)
    .all<{
      id: string;
      descricao: string;
      valorCentavos: number;
      data: string | null;
      categoria: string;
      origem: string;
      banco: string | null;
      cobrarDe: string | null;
      parcelaAtual: number | null;
      parcelaTotal: number | null;
      pago: number;
    }>();

  const transacoes = results.map((t) => ({
    id: t.id,
    descricao: t.descricao,
    valor: deCentavos(t.valorCentavos),
    ...(t.data ? { data: t.data } : {}),
    categoria: t.categoria,
    origem: t.origem,
    ...(t.banco ? { banco: t.banco } : {}),
    ...(t.cobrarDe ? { cobrarDe: t.cobrarDe } : {}),
    ...(t.parcelaAtual && t.parcelaTotal
      ? { parcelamento: { parcelaAtual: t.parcelaAtual, parcelaTotal: t.parcelaTotal } }
      : {}),
    ...(t.pago ? { pago: true } : {}),
  }));

  let ganhos: unknown = [];
  try {
    ganhos = JSON.parse(fatura.ganhos);
  } catch {
    // Coluna corrompida não deve derrubar a tela: segue sem ganhos.
  }

  let bancosPagos: unknown = [];
  try {
    bancosPagos = JSON.parse(fatura.bancosPagos);
  } catch {
    // Idem: sem a marcação de pagos, o resto da fatura continua abrindo.
  }

  let cobrancasRecebidas: unknown = [];
  try {
    cobrancasRecebidas = JSON.parse(fatura.cobrancasRecebidas);
  } catch {
    // Idem.
  }

  return responderJson(200, {
    competencia: mes,
    totalGasto: transacoes.reduce((soma, t) => soma + t.valor, 0),
    transacoes,
    ganhos,
    bancosPagos,
    cobrancasRecebidas,
    ...(fatura.resumo ? { resumo: fatura.resumo, resumoGeradoEm: fatura.resumoGeradoEm } : {}),
  });
};

/**
 * Muda o mês de um registro salvo no mês errado. O histórico guarda um registro por mês: se o
 * mês novo já tem um, só substitui com `substituir: true` (senão 409 e nada muda).
 */
export const onRequestPatch = async ({ request, env, params }: Contexto): Promise<Response> => {
  if (!origemPermitida(request, env)) return responderJson(403, { erro: 'origem-nao-permitida' });

  const mes = lerMes(params);
  if (!mes) return responderJson(400, { erro: 'mes-invalido' });

  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB) return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return responderJson(400, { erro: 'json-invalido' });
  }
  const validado = moverFaturaSchema.safeParse(corpo);
  if (!validado.success) return responderJson(400, { erro: 'entrada-invalida' });
  const { novoMes, substituir } = validado.data;
  if (novoMes === mes) return responderJson(400, { erro: 'mesmo-mes' });

  let resultado;
  try {
    resultado = await mudarMesDaFatura(env.DB, usuarioId, mes, novoMes, substituir);
  } catch (erro) {
    console.error('falha ao mudar o mês:', erro instanceof Error ? erro.name : 'desconhecido');
    return responderJson(500, { erro: 'falha-ao-salvar' });
  }
  if (resultado === 'nao-encontrada') return responderJson(404, { erro: 'nao-encontrada' });
  if (resultado === 'mes-ocupado') return responderJson(409, { erro: 'mes-ocupado' });
  return responderJson(200, { competencia: novoMes });
};

export const onRequestDelete = async ({ request, env, params }: Contexto): Promise<Response> => {
  if (!origemPermitida(request, env)) return responderJson(403, { erro: 'origem-nao-permitida' });

  const mes = lerMes(params);
  if (!mes) return responderJson(400, { erro: 'mes-invalido' });

  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB) return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  await env.DB.batch([
    env.DB.prepare(
      `DELETE FROM "transacao" WHERE "userId" = ? AND "faturaId" IN
         (SELECT "id" FROM "fatura" WHERE "userId" = ? AND "mesRef" = ?)`
    ).bind(usuarioId, usuarioId, mes),
    env.DB.prepare(`DELETE FROM "fatura" WHERE "userId" = ? AND "mesRef" = ?`).bind(usuarioId, mes),
  ]);

  return responderJson(200, { ok: true });
};
