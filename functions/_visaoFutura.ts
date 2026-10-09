import {
  copiarParaFuturo,
  planejamentoFuturoSchema,
  referenciaFuturaSchema,
} from '../src/lib/visaoFutura';
import type { PlanejamentoFuturo } from '../src/lib/visaoFutura';
import { mesSeguinte } from '../src/lib/despesasFixas';
import type { DespesaFixa } from '../src/lib/despesasFixas';
import type { Relatorio } from '../src/types';
import { deCentavos } from './_faturas';
import type { BancoD1 } from './_d1';

export async function ultimaReferencia(db: BancoD1, usuarioId: string) {
  const linha = await db
    .prepare(
      `SELECT "id", "mesRef" AS competencia, "atualizadoEm" FROM "fatura" WHERE "userId" = ? ORDER BY "mesRef" DESC LIMIT 1`
    )
    .bind(usuarioId)
    .first();
  return linha ? referenciaFuturaSchema.parse(linha) : null;
}

export async function lerPlanejamento(
  db: BancoD1,
  usuarioId: string
): Promise<PlanejamentoFuturo | null> {
  const linha = await db
    .prepare(
      `SELECT "id", "versao", "mesBase", "mesFuturo", "referenciaId", "referenciaAtualizadaEm", "base", "futuro", "atualizadoEm" FROM "planejamentoFuturo" WHERE "userId" = ?`
    )
    .bind(usuarioId)
    .first<{ base: string; futuro: string }>();
  return linha
    ? planejamentoFuturoSchema.parse({
        ...linha,
        base: JSON.parse(linha.base),
        futuro: JSON.parse(linha.futuro),
      })
    : null;
}

/** A referência vem sempre do banco da própria pessoa, nunca do corpo enviado. */
export async function prepararPlanejamento(
  db: BancoD1,
  usuarioId: string,
  referencia: NonNullable<Awaited<ReturnType<typeof ultimaReferencia>>>
): Promise<PlanejamentoFuturo> {
  const [fatura, transacoes, fixas] = await Promise.all([
    db
      .prepare(`SELECT "ganhos" FROM "fatura" WHERE "id" = ? AND "userId" = ?`)
      .bind(referencia.id, usuarioId)
      .first<{ ganhos: string }>(),
    db
      .prepare(
        `SELECT "id", "descricao", "valorCentavos", "data", "categoria", "origem", "banco", "cobrarDe", "parcelaAtual", "parcelaTotal" FROM "transacao" WHERE "faturaId" = ? AND "userId" = ?`
      )
      .bind(referencia.id, usuarioId)
      .all<{
        id: string;
        descricao: string;
        valorCentavos: number;
        data: string | null;
        categoria: Relatorio['transacoes'][number]['categoria'];
        origem: 'fatura' | 'manual' | 'estorno';
        banco: string | null;
        cobrarDe: string | null;
        parcelaAtual: number | null;
        parcelaTotal: number | null;
      }>(),
    db
      .prepare(
        `SELECT "id", "descricao", "valorCentavos", "categoria", "inicioMes", "fimMes" FROM "despesaFixa" WHERE "userId" = ?`
      )
      .bind(usuarioId)
      .all<Omit<DespesaFixa, 'valor'> & { valorCentavos: number }>(),
  ]);
  if (!fatura) throw new Error('referencia-ausente');
  const relatorio: Relatorio = {
    competencia: referencia.competencia,
    totalGasto: 0,
    ganhos: JSON.parse(fatura.ganhos),
    transacoes: transacoes.results.map((t) => ({
      id: t.id,
      descricao: t.descricao,
      valor: deCentavos(t.valorCentavos),
      categoria: t.categoria,
      origem: t.origem,
      ...(t.data ? { data: t.data } : {}),
      ...(t.banco ? { banco: t.banco } : {}),
      ...(t.cobrarDe ? { cobrarDe: t.cobrarDe } : {}),
      ...(t.parcelaAtual && t.parcelaTotal
        ? { parcelamento: { parcelaAtual: t.parcelaAtual, parcelaTotal: t.parcelaTotal } }
        : {}),
    })),
  };
  const conteudos = copiarParaFuturo(
    relatorio,
    fixas.results.map((f) => ({ ...f, valor: deCentavos(f.valorCentavos) }))
  );
  return planejamentoFuturoSchema.parse({
    id: crypto.randomUUID(),
    versao: 1,
    mesBase: referencia.competencia,
    mesFuturo: mesSeguinte(referencia.competencia),
    referenciaId: referencia.id,
    referenciaAtualizadaEm: referencia.atualizadoEm,
    ...conteudos,
    atualizadoEm: new Date().toISOString(),
  });
}
