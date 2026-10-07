import type { BancoD1, ComandoD1 } from './_d1';

/**
 * Resumo de pagamentos de um mês salvo: quantos itens há para pagar e quantos já foram pagos.
 * Os itens são a fatura de cada banco (marcada em `fatura.bancosPagos`), os gastos manuais
 * (`transacao.pago`) e as despesas fixas que valem no mês (marcadas em `despesaFixaPaga`).
 * Mesma conta da tabela "Pagamentos do mês".
 */

export interface ResumoDePagamentos {
  total: number;
  pagos: number;
}

export interface RegraParaPagamento {
  id: string;
  inicioMes: string;
  fimMes: string | null;
}

/** Lógica pura, para testar sem banco. */
export function contarPagamentos(entrada: {
  mes: string;
  /** Bancos com fatura no mês (gasto líquido positivo). */
  bancos: string[];
  bancosPagos: string[];
  /** Um item por gasto manual do mês: se já está pago. */
  manuais?: boolean[];
  regras: RegraParaPagamento[];
  /** Ids das despesas fixas pagas neste mês. */
  fixasPagas: ReadonlySet<string>;
}): ResumoDePagamentos {
  const { mes, bancos, bancosPagos, manuais = [], regras, fixasPagas } = entrada;
  const fixasDoMes = regras.filter(
    (r) => r.inicioMes <= mes && (r.fimMes === null || mes <= r.fimMes)
  );
  return {
    total: bancos.length + manuais.length + fixasDoMes.length,
    pagos:
      bancos.filter((b) => bancosPagos.includes(b)).length +
      manuais.filter(Boolean).length +
      fixasDoMes.filter((r) => fixasPagas.has(r.id)).length,
  };
}

function lerLista(json: string): string[] {
  try {
    const valor: unknown = JSON.parse(json);
    return Array.isArray(valor)
      ? valor.filter((v): v is string => typeof v === 'string')
      : [];
  } catch {
    return [];
  }
}

/**
 * Recalcula e grava o resumo de todos os meses salvos da pessoa. Chamado depois de qualquer
 * mudança que altere o que há para pagar ou o que está pago. Nunca derruba a ação que a chamou:
 * se falhar, o resumo fica desatualizado até a próxima mudança.
 */
export async function recalcularPagamentos(
  db: BancoD1,
  usuarioId: string
): Promise<void> {
  try {
    const [faturas, bancos, manuais, regras, pagas] = await Promise.all([
      db
        .prepare(
          `SELECT "id","mesRef","bancosPagos","pagamentosTotal","pagamentosPagos" FROM "fatura" WHERE "userId" = ?`
        )
        .bind(usuarioId)
        .all<{
          id: string;
          mesRef: string;
          bancosPagos: string;
          pagamentosTotal: number;
          pagamentosPagos: number;
        }>(),
      db
        .prepare(
          `SELECT "faturaId", "banco" FROM "transacao"
            WHERE "userId" = ? AND "banco" IS NOT NULL
            GROUP BY "faturaId", "banco" HAVING SUM("valorCentavos") > 0`
        )
        .bind(usuarioId)
        .all<{ faturaId: string; banco: string }>(),
      db
        .prepare(
          `SELECT "faturaId", "pago" FROM "transacao" WHERE "userId" = ? AND "origem" = 'manual' AND "valorCentavos" > 0`
        )
        .bind(usuarioId)
        .all<{ faturaId: string; pago: number }>(),
      db
        .prepare(`SELECT "id","inicioMes","fimMes" FROM "despesaFixa" WHERE "userId" = ?`)
        .bind(usuarioId)
        .all<RegraParaPagamento>(),
      db
        .prepare(`SELECT "despesaId","mesRef" FROM "despesaFixaPaga" WHERE "userId" = ?`)
        .bind(usuarioId)
        .all<{ despesaId: string; mesRef: string }>(),
    ]);

    const comandos: ComandoD1[] = [];
    for (const f of faturas.results) {
      const resumo = contarPagamentos({
        mes: f.mesRef,
        bancos: bancos.results.filter((b) => b.faturaId === f.id).map((b) => b.banco),
        bancosPagos: lerLista(f.bancosPagos),
        manuais: manuais.results.filter((m) => m.faturaId === f.id).map((m) => m.pago === 1),
        regras: regras.results,
        fixasPagas: new Set(
          pagas.results.filter((p) => p.mesRef === f.mesRef).map((p) => p.despesaId)
        ),
      });
      if (resumo.total === f.pagamentosTotal && resumo.pagos === f.pagamentosPagos)
        continue;
      comandos.push(
        db
          .prepare(
            `UPDATE "fatura" SET "pagamentosTotal" = ?, "pagamentosPagos" = ? WHERE "id" = ? AND "userId" = ?`
          )
          .bind(resumo.total, resumo.pagos, f.id, usuarioId)
      );
    }
    if (comandos.length > 0) await db.batch(comandos);
  } catch (erro) {
    console.error(
      'falha ao recalcular pagamentos:',
      erro instanceof Error ? erro.name : 'desconhecido'
    );
  }
}
