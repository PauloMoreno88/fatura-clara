import { z } from 'zod';

import { CATEGORIAS } from '../src/types';

/**
 * Lógica pura do histórico de faturas: validação do corpo, conversão para
 * centavos e de volta. Sem I/O, para dar para testar sem Worker nem banco.
 */

export const MAX_TRANSACOES_POR_FATURA = 1000;
const MAX_GANHOS = 50;

const competenciaSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

// Valor monetário: finito e com teto, para não gravar lixo (NaN/Infinity/1e308).
const valorSchema = z.number().finite().min(-1e9).max(1e9);

const transacaoSchema = z.object({
  descricao: z.string().min(1).max(200),
  valor: valorSchema,
  data: z.string().max(10).optional(),
  categoria: z.enum(CATEGORIAS),
  origem: z.enum(['fatura', 'manual', 'estorno']),
  banco: z.string().trim().min(1).max(40).optional(),
  /** Quem usou o cartão e deve este valor; ausente = gasto da própria pessoa. */
  cobrarDe: z.string().trim().min(1).max(60).optional(),
  parcelamento: z
    .object({
      parcelaAtual: z.number().int().min(1).max(999),
      parcelaTotal: z.number().int().min(1).max(999),
    })
    .optional(),
  /** Gasto manual já pago ("Pagamentos do mês"). */
  pago: z.boolean().optional(),
});

export const faturaEntradaSchema = z.object({
  competencia: competenciaSchema,
  transacoes: z.array(transacaoSchema).min(1).max(MAX_TRANSACOES_POR_FATURA),
  ganhos: z
    .array(z.object({ descricao: z.string().max(100), valor: valorSchema }))
    .max(MAX_GANHOS)
    .default([]),
  /** Bancos da fatura marcados como pagos neste mês. */
  bancosPagos: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  /** Pessoas da tabela "Cobrar pessoas" que já pagaram o que deviam neste mês. */
  cobrancasRecebidas: z.array(z.string().trim().min(1).max(60)).max(100).default([]),
});

export type FaturaEntrada = z.infer<typeof faturaEntradaSchema>;

/** Mudar o mês de um registro salvo. `substituir` autoriza apagar o que já houver no mês novo. */
export const moverFaturaSchema = z.object({
  novoMes: competenciaSchema,
  substituir: z.boolean().default(false),
});

/** O D1 aceita no máximo 100 parâmetros por comando. */
export const LIMITE_DE_PARAMETROS_D1 = 100;

/** Colunas da tabela "transacao" no INSERT, na ordem de `valoresDaTransacao`. */
export const COLUNAS_TRANSACAO = [
  'id',
  'faturaId',
  'userId',
  'descricao',
  'valorCentavos',
  'data',
  'categoria',
  'origem',
  'banco',
  'cobrarDe',
  'parcelaAtual',
  'parcelaTotal',
  'pago',
] as const;

/**
 * Quantas transações cabem num INSERT sem passar do limite de parâmetros. Calculado das
 * colunas: ao criar uma coluna, o lote diminui sozinho (13 colunas: 7 linhas, 91 parâmetros).
 */
export const LINHAS_POR_INSERT = Math.floor(LIMITE_DE_PARAMETROS_D1 / COLUNAS_TRANSACAO.length);

/** Valores de uma transação para o INSERT, na ordem de `COLUNAS_TRANSACAO`. */
export function valoresDaTransacao(
  t: FaturaEntrada['transacoes'][number],
  ids: { id: string; faturaId: string; usuarioId: string }
): (string | number | null)[] {
  return [
    ids.id,
    ids.faturaId,
    ids.usuarioId,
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
  ];
}

export function paraCentavos(valor: number): number {
  return Math.round(valor * 100);
}

export function deCentavos(centavos: number): number {
  return centavos / 100;
}

/** Total recalculado no servidor — nunca confiamos no total enviado pelo cliente. */
export function totalEmCentavos(transacoes: FaturaEntrada['transacoes']): number {
  return transacoes.reduce((soma, t) => soma + paraCentavos(t.valor), 0);
}

/** Resumo exibido na lista do histórico. */
export interface ResumoFatura {
  competencia: string;
  total: number;
  quantidade: number;
  atualizadoEm: string;
  /** Soma dos ganhos informados no mês (renda e outros), em reais. */
  ganhos: number;
  /** Itens a pagar no mês (fatura de cada banco, gastos manuais e despesas fixas) e quantos já estão pagos. */
  pagamentos: { total: number; pagos: number };
  /** Resumo em texto do mês (Gemini), se já foi gerado. */
  resumo?: string;
}

/** Soma os ganhos guardados (JSON da coluna "fatura.ganhos"). Coluna corrompida soma zero. */
export function somarGanhos(json: string): number {
  try {
    const lista: unknown = JSON.parse(json);
    if (!Array.isArray(lista)) return 0;
    return lista.reduce<number>((soma, g: unknown) => {
      const valor = (g as { valor?: unknown } | null)?.valor;
      return typeof valor === 'number' && Number.isFinite(valor) ? soma + valor : soma;
    }, 0);
  } catch {
    return 0;
  }
}

export function mesValido(texto: string): boolean {
  return competenciaSchema.safeParse(texto).success;
}
