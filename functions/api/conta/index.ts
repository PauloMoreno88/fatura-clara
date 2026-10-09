import { obterUsuarioId, origemPermitida, responderJson } from '../../_sessao';
import type { EnvAuth } from '../../_auth';

/**
 * DELETE /api/conta → apaga a conta e TODOS os dados da pessoa (LGPD, art. 18).
 *
 * Apagamos cada tabela explicitamente, sem depender de ON DELETE CASCADE, e tudo
 * em uma transação: ou some tudo, ou nada muda. A ordem vai dos dados filhos
 * para o usuário.
 */
export const onRequestDelete = async ({
  request,
  env,
}: {
  request: Request;
  env: EnvAuth;
}): Promise<Response> => {
  if (!origemPermitida(request, env))
    return responderJson(403, { erro: 'origem-nao-permitida' });

  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB)
    return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  const db = env.DB;
  try {
    await db.batch([
      db.prepare(`DELETE FROM "planejamentoFuturo" WHERE "userId" = ?`).bind(usuarioId),
      db.prepare(`DELETE FROM "transacao" WHERE "userId" = ?`).bind(usuarioId),
      db.prepare(`DELETE FROM "fatura" WHERE "userId" = ?`).bind(usuarioId),
      db.prepare(`DELETE FROM "resumoUso" WHERE "userId" = ?`).bind(usuarioId),
      db.prepare(`DELETE FROM "despesaFixaPaga" WHERE "userId" = ?`).bind(usuarioId),
      db.prepare(`DELETE FROM "orcamentoCategoria" WHERE "userId" = ?`).bind(usuarioId),
      db.prepare(`DELETE FROM "despesaFixa" WHERE "userId" = ?`).bind(usuarioId),
      db.prepare(`DELETE FROM "session" WHERE "userId" = ?`).bind(usuarioId),
      db.prepare(`DELETE FROM "account" WHERE "userId" = ?`).bind(usuarioId),
      db.prepare(`DELETE FROM "user" WHERE "id" = ?`).bind(usuarioId),
    ]);
  } catch (erro) {
    console.error(
      'falha ao excluir conta:',
      erro instanceof Error ? erro.name : 'desconhecido'
    );
    return responderJson(500, { erro: 'falha-ao-excluir' });
  }

  return responderJson(200, { ok: true });
};
