import { faturaEntradaSchema, deCentavos, paraCentavos, totalEmCentavos } from '../../_faturas';
import type { ResumoFatura } from '../../_faturas';
import { recalcularPagamentos } from '../../_pagamentos';
import { obterUsuarioId, origemPermitida, responderJson } from '../../_sessao';
import type { ComandoD1 } from '../../_d1';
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

// SQLite/D1 aceita no máximo 100 parâmetros por comando; com 12 colunas por
// linha, são 8 transações por INSERT (96 parâmetros).
const LINHAS_POR_INSERT = 8;
const COLUNAS_TRANSACAO = 13;

export const onRequestGet = async ({ request, env }: Contexto): Promise<Response> => {
  const usuarioId = await obterUsuarioId(request, env);
  if (usuarioId === 'config-ausente' || !env.DB) return responderJson(500, { erro: 'config-ausente' });
  if (!usuarioId) return responderJson(401, { erro: 'nao-autenticado' });

  const { results } = await env.DB.prepare(
    `SELECT f."mesRef", f."totalCentavos", f."atualizadoEm", f."pagamentosTotal", f."pagamentosPagos",
            (SELECT COUNT(*) FROM "transacao" t WHERE t."faturaId" = f."id") AS quantidade
       FROM "fatura" f
      WHERE f."userId" = ?
      ORDER BY f."mesRef" DESC`
  )
    .bind(usuarioId)
    .all<{
      mesRef: string;
      totalCentavos: number;
      atualizadoEm: string;
      pagamentosTotal: number;
      pagamentosPagos: number;
      quantidade: number;
    }>();

  const faturas: ResumoFatura[] = results.map((r) => ({
    competencia: r.mesRef,
    total: deCentavos(r.totalCentavos),
    quantidade: r.quantidade,
    atualizadoEm: r.atualizadoEm,
    pagamentos: { total: r.pagamentosTotal, pagos: r.pagamentosPagos },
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
  const { competencia, transacoes, ganhos, bancosPagos, cobrancasRecebidas } = validado.data;

  const db = env.DB;
  const agora = new Date().toISOString();
  const faturaId = crypto.randomUUID();

  const comandos: ComandoD1[] = [
    // Substitui o mês inteiro: apaga as transações e a fatura antigas, se houver.
    db
      .prepare(
        `DELETE FROM "transacao" WHERE "userId" = ? AND "faturaId" IN
           (SELECT "id" FROM "fatura" WHERE "userId" = ? AND "mesRef" = ?)`
      )
      .bind(usuarioId, usuarioId, competencia),
    db
      .prepare(`DELETE FROM "fatura" WHERE "userId" = ? AND "mesRef" = ?`)
      .bind(usuarioId, competencia),
    db
      .prepare(
        `INSERT INTO "fatura" ("id","userId","mesRef","totalCentavos","ganhos","bancosPagos","cobrancasRecebidas","criadoEm","atualizadoEm")
         VALUES (?,?,?,?,?,?,?,?,?)`
      )
      .bind(
        faturaId,
        usuarioId,
        competencia,
        totalEmCentavos(transacoes),
        JSON.stringify(ganhos),
        JSON.stringify(bancosPagos),
        JSON.stringify(cobrancasRecebidas),
        agora,
        agora
      ),
  ];

  for (let i = 0; i < transacoes.length; i += LINHAS_POR_INSERT) {
    const lote = transacoes.slice(i, i + LINHAS_POR_INSERT);
    const marcadores = lote.map(() => `(${new Array(COLUNAS_TRANSACAO).fill('?').join(',')})`).join(',');
    const valores = lote.flatMap((t) => [
      crypto.randomUUID(),
      faturaId,
      usuarioId,
      t.descricao,
      paraCentavos(t.valor),
      t.data ?? null,
      t.categoria,
      t.origem,
      t.banco ?? null,
      t.cobrarDe ?? null,
      t.parcelamento?.parcelaAtual ?? null,
      t.parcelamento?.parcelaTotal ?? null,
      t.origem === 'manual' && t.pago ? 1 : 0,
    ]);
    comandos.push(
      db
        .prepare(
          `INSERT INTO "transacao"
             ("id","faturaId","userId","descricao","valorCentavos","data","categoria","origem","banco","cobrarDe","parcelaAtual","parcelaTotal","pago")
           VALUES ${marcadores}`
        )
        .bind(...valores)
    );
  }

  try {
    // Uma transação só: ou o mês é substituído por inteiro, ou nada muda.
    await db.batch(comandos);
  } catch (erro) {
    // O conteúdo da fatura nunca vai para o log; só o tipo da falha.
    console.error('falha ao salvar fatura:', erro instanceof Error ? erro.name : 'desconhecido');
    return responderJson(500, { erro: 'falha-ao-salvar' });
  }

  await recalcularPagamentos(db, usuarioId);
  return responderJson(200, { competencia });
};
