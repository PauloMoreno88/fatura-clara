import { iniciarFuturoSchema, salvarFuturoSchema } from '../../src/lib/visaoFutura';
import { lerPlanejamento, prepararPlanejamento, ultimaReferencia } from '../_visaoFutura';
import { obterUsuarioId, origemPermitida, responderJson } from '../_sessao';
import type { EnvAuth } from '../_auth';

interface Contexto {
  request: Request;
  env: EnvAuth;
}
const MAX_CORPO = 1_500_000;

export const onRequest = async ({ request, env }: Contexto): Promise<Response> => {
  if (!['GET', 'POST', 'PUT'].includes(request.method))
    return responderJson(405, { erro: 'metodo-nao-permitido' });
  if (request.method !== 'GET' && !origemPermitida(request, env))
    return responderJson(403, { erro: 'origem-nao-permitida' });
  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB)
    return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });
  const db = env.DB;
  try {
    const [referencia, planejamento] = await Promise.all([
      ultimaReferencia(db, usuarioId),
      lerPlanejamento(db, usuarioId),
    ]);
    if (request.method === 'GET') return responderJson(200, { referencia, planejamento });
    if (!referencia) return responderJson(409, { erro: 'sem-referencia' });
    if (Number(request.headers.get('Content-Length')) > MAX_CORPO)
      return responderJson(413, { erro: 'entrada-grande' });
    const texto = await request.text();
    if (texto.length > MAX_CORPO) return responderJson(413, { erro: 'entrada-grande' });
    let corpo: unknown;
    try {
      corpo = JSON.parse(texto);
    } catch {
      return responderJson(400, { erro: 'json-invalido' });
    }

    if (request.method === 'POST') {
      const entrada = iniciarFuturoSchema.safeParse(corpo);
      if (!entrada.success) return responderJson(400, { erro: 'entrada-invalida' });
      const e = entrada.data;
      if (
        referencia.id !== e.referenciaId ||
        referencia.atualizadoEm !== e.referenciaAtualizadaEm
      )
        return responderJson(409, { erro: 'referencia-mudou' });
      if (
        (planejamento?.id ?? null) !== e.anteriorId ||
        (planejamento?.versao ?? null) !== e.anteriorVersao
      )
        return responderJson(409, { erro: 'conflito' });
      const novo = await prepararPlanejamento(db, usuarioId, referencia);
      // O SELECT também confere a referência dentro da gravação: não cria a cópia de um mês antigo.
      const resultado = await db
        .prepare(
          `
        INSERT INTO "planejamentoFuturo" ("userId", "id", "versao", "mesBase", "mesFuturo", "referenciaId", "referenciaAtualizadaEm", "base", "futuro", "atualizadoEm")
        SELECT ?, ?, 1, ?, ?, ?, ?, ?, ?, ?
        WHERE EXISTS (SELECT 1 FROM "fatura" WHERE "userId" = ? AND "id" = ? AND "atualizadoEm" = ? AND "mesRef" = (SELECT MAX("mesRef") FROM "fatura" WHERE "userId" = ?))
        ON CONFLICT ("userId") DO UPDATE SET "id" = excluded."id", "versao" = 1, "mesBase" = excluded."mesBase", "mesFuturo" = excluded."mesFuturo", "referenciaId" = excluded."referenciaId", "referenciaAtualizadaEm" = excluded."referenciaAtualizadaEm", "base" = excluded."base", "futuro" = excluded."futuro", "atualizadoEm" = excluded."atualizadoEm"
        WHERE "planejamentoFuturo"."id" = ? AND "planejamentoFuturo"."versao" = ?
      `
        )
        .bind(
          usuarioId,
          novo.id,
          novo.mesBase,
          novo.mesFuturo,
          novo.referenciaId,
          novo.referenciaAtualizadaEm,
          JSON.stringify(novo.base),
          JSON.stringify(novo.futuro),
          novo.atualizadoEm,
          usuarioId,
          referencia.id,
          referencia.atualizadoEm,
          usuarioId,
          e.anteriorId,
          e.anteriorVersao
        )
        .run();
      if (resultado.meta.changes !== 1) return responderJson(409, { erro: 'conflito' });
      return responderJson(200, { planejamento: novo });
    }

    const entrada = salvarFuturoSchema.safeParse(corpo);
    if (!entrada.success) return responderJson(400, { erro: 'entrada-invalida' });
    const e = entrada.data;
    if (!planejamento || planejamento.id !== e.id || planejamento.versao !== e.versao)
      return responderJson(409, { erro: 'conflito' });
    if (
      planejamento.referenciaId !== referencia.id ||
      planejamento.referenciaAtualizadaEm !== referencia.atualizadoEm
    )
      return responderJson(409, { erro: 'referencia-mudou' });
    const atualizadoEm = new Date().toISOString();
    const resultado = await db
      .prepare(
        `UPDATE "planejamentoFuturo" SET "futuro" = ?, "versao" = "versao" + 1, "atualizadoEm" = ? WHERE "userId" = ? AND "id" = ? AND "versao" = ? AND EXISTS (SELECT 1 FROM "fatura" WHERE "userId" = ? AND "id" = ? AND "atualizadoEm" = ? AND "mesRef" = (SELECT MAX("mesRef") FROM "fatura" WHERE "userId" = ?))`
      )
      .bind(
        JSON.stringify(e.futuro),
        atualizadoEm,
        usuarioId,
        e.id,
        e.versao,
        usuarioId,
        referencia.id,
        referencia.atualizadoEm,
        usuarioId
      )
      .run();
    if (resultado.meta.changes !== 1) return responderJson(409, { erro: 'conflito' });
    return responderJson(200, { versao: e.versao + 1, atualizadoEm });
  } catch (erro) {
    console.error(
      'falha na visao futura:',
      erro instanceof Error ? erro.name : 'desconhecido'
    );
    return responderJson(500, { erro: 'indisponivel' });
  }
};
