import {
  COLUNAS_TRANSACAO,
  LINHAS_POR_INSERT,
  totalEmCentavos,
  valoresDaTransacao,
} from './_faturas';
import type { FaturaEntrada } from './_faturas';
import type { BancoD1, ComandoD1 } from './_d1';

/** O resumo em texto que o mês já tinha antes de ser salvo de novo. */
export interface ResumoAnterior {
  resumo: string | null;
  resumoGeradoEm: string | null;
}

/**
 * Salva o mês, substituindo o registro antigo (se houver), numa transação só: ou o mês é
 * substituído por inteiro, ou nada muda. Salvar de novo recria a fatura, então o resumo em texto
 * que ela já tinha é copiado para o registro novo (a pessoa decide na tela se quer outro).
 * Devolve o resumo anterior, ou `null` se o mês era novo.
 */
export async function substituirMes(
  db: BancoD1,
  usuarioId: string,
  entrada: FaturaEntrada
): Promise<ResumoAnterior | null> {
  const { competencia, transacoes, ganhos, bancosPagos, cobrancasRecebidas } = entrada;
  const agora = new Date().toISOString();
  const faturaId = crypto.randomUUID();

  const anterior = await db
    .prepare(`SELECT "resumo","resumoGeradoEm" FROM "fatura" WHERE "userId" = ? AND "mesRef" = ?`)
    .bind(usuarioId, competencia)
    .first<ResumoAnterior>();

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
        `INSERT INTO "fatura" ("id","userId","mesRef","totalCentavos","ganhos","bancosPagos","cobrancasRecebidas","criadoEm","atualizadoEm","resumo","resumoGeradoEm")
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`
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
        agora,
        anterior?.resumo ?? null,
        anterior?.resumoGeradoEm ?? null
      ),
  ];

  for (let i = 0; i < transacoes.length; i += LINHAS_POR_INSERT) {
    const lote = transacoes.slice(i, i + LINHAS_POR_INSERT);
    const marcadores = lote
      .map(() => `(${new Array(COLUNAS_TRANSACAO.length).fill('?').join(',')})`)
      .join(',');
    const valores = lote.flatMap((t) =>
      valoresDaTransacao(t, { id: crypto.randomUUID(), faturaId, usuarioId })
    );
    comandos.push(
      db
        .prepare(
          `INSERT INTO "transacao"
             (${COLUNAS_TRANSACAO.map((c) => `"${c}"`).join(',')})
           VALUES ${marcadores}`
        )
        .bind(...valores)
    );
  }

  await db.batch(comandos);
  return anterior;
}
