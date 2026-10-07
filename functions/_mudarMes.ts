import { recalcularPagamentos } from './_pagamentos';
import type { BancoD1 } from './_d1';

export type ResultadoMudarMes = 'ok' | 'nao-encontrada' | 'mes-ocupado';

/**
 * Muda o mês de um registro salvo (de `mes` para `novoMes`). O histórico guarda um registro
 * por mês: se `novoMes` já tem um, só o substitui com `substituir`; senão nada muda.
 * Tudo filtrado pelo `usuarioId` da sessão.
 */
export async function mudarMesDaFatura(
  db: BancoD1,
  usuarioId: string,
  mes: string,
  novoMes: string,
  substituir: boolean
): Promise<ResultadoMudarMes> {
  const buscar = (m: string) =>
    db
      .prepare(`SELECT "id" FROM "fatura" WHERE "userId" = ? AND "mesRef" = ?`)
      .bind(usuarioId, m)
      .first<{ id: string }>();
  const [origem, destino] = await Promise.all([buscar(mes), buscar(novoMes)]);
  if (!origem) return 'nao-encontrada';
  if (destino && !substituir) return 'mes-ocupado';

  // Uma transação só: ou o registro muda de mês (e o do mês novo, se havia, sai), ou nada muda.
  await db.batch([
    ...(destino
      ? [
          db
            .prepare(`DELETE FROM "transacao" WHERE "userId" = ? AND "faturaId" = ?`)
            .bind(usuarioId, destino.id),
          db.prepare(`DELETE FROM "fatura" WHERE "userId" = ? AND "id" = ?`).bind(usuarioId, destino.id),
        ]
      : []),
    db
      .prepare(`UPDATE "fatura" SET "mesRef" = ?, "atualizadoEm" = ? WHERE "userId" = ? AND "id" = ?`)
      .bind(novoMes, new Date().toISOString(), usuarioId, origem.id),
  ]);

  // As despesas fixas e as pagas dependem do mês: o resumo "tudo pago" muda junto.
  await recalcularPagamentos(db, usuarioId);
  return 'ok';
}
