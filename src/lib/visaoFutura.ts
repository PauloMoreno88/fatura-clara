import { z } from 'zod';
import { CATEGORIAS } from '../types';
import type { Relatorio } from '../types';
import { comoTransacoes, mesSeguinte } from './despesasFixas';
import type { DespesaFixa } from './despesasFixas';

const mesSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const valorSchema = z
  .number()
  .finite()
  .min(-1e9)
  .max(1e9)
  .transform((v) => Math.round(v * 100) / 100);
const idSchema = z.string().min(1).max(100);
export const MAX_GASTOS_FUTUROS = 1200;
export const gastoFuturoSchema = z.object({
  id: idSchema,
  descricao: z.string().trim().min(1).max(200),
  valor: valorSchema,
  categoria: z.enum(CATEGORIAS),
  origem: z.enum(['fatura', 'manual', 'estorno', 'fixa']),
  incluido: z.boolean(),
  data: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  banco: z.string().trim().min(1).max(40).optional(),
  cobrarDe: z.string().trim().min(1).max(60).optional(),
  parcelamento: z
    .object({
      parcelaAtual: z.number().int().min(1).max(999),
      parcelaTotal: z.number().int().min(1).max(999),
    })
    .refine((p) => p.parcelaAtual <= p.parcelaTotal)
    .optional(),
});
export const ganhoFuturoSchema = z.object({
  id: idSchema,
  descricao: z.string().trim().min(1).max(100),
  valor: valorSchema,
});
export const conteudoFuturoSchema = z
  .object({
    transacoes: z.array(gastoFuturoSchema).max(MAX_GASTOS_FUTUROS),
    ganhos: z.array(ganhoFuturoSchema).max(50),
  })
  .refine(
    (c) =>
      new Set(c.transacoes.map((t) => t.id)).size === c.transacoes.length &&
      new Set(c.ganhos.map((g) => g.id)).size === c.ganhos.length,
    { message: 'IDs repetidos' }
  );
export const referenciaFuturaSchema = z.object({
  id: idSchema,
  competencia: mesSchema,
  atualizadoEm: z.string(),
});
export const planejamentoFuturoSchema = z.object({
  id: z.string().uuid(),
  versao: z.number().int().min(1),
  mesBase: mesSchema,
  mesFuturo: mesSchema,
  referenciaId: idSchema,
  referenciaAtualizadaEm: z.string(),
  base: conteudoFuturoSchema,
  futuro: conteudoFuturoSchema,
  atualizadoEm: z.string(),
});
export const estadoVisaoFuturaSchema = z.object({
  referencia: referenciaFuturaSchema.nullable(),
  planejamento: planejamentoFuturoSchema.nullable(),
});
export const iniciarFuturoSchema = z.object({
  referenciaId: idSchema,
  referenciaAtualizadaEm: z.string().max(40),
  anteriorId: z.string().uuid().nullable(),
  anteriorVersao: z.number().int().min(1).nullable(),
});
export const salvarFuturoSchema = z.object({
  id: z.string().uuid(),
  versao: z.number().int().min(1),
  futuro: conteudoFuturoSchema,
});
export type GastoFuturo = z.infer<typeof gastoFuturoSchema>;
export type GanhoFuturo = z.infer<typeof ganhoFuturoSchema>;
export type ConteudoFuturo = z.infer<typeof conteudoFuturoSchema>;
export type PlanejamentoFuturo = z.infer<typeof planejamentoFuturoSchema>;
export type EstadoVisaoFutura = z.infer<typeof estadoVisaoFuturaSchema>;

/** Cópia independente; a comparação preserva os valores reais de origem. */
export function copiarParaFuturo(
  relatorio: Relatorio,
  regras: DespesaFixa[]
): { base: ConteudoFuturo; futuro: ConteudoFuturo } {
  const mes = relatorio.competencia!;
  const proximo = mesSeguinte(mes);
  const itens = relatorio.transacoes.filter((t) => t.origem !== 'fixa');
  const converter = (t: Relatorio['transacoes'][number]): GastoFuturo => {
    const { pago: _pago, ...resto } = t;
    return { ...resto, incluido: true };
  };
  const base: ConteudoFuturo = {
    transacoes: [...itens, ...comoTransacoes(regras, mes)].map(converter),
    ganhos: relatorio.ganhos.map((g, i) => ({
      ...g,
      descricao: g.descricao.trim() || `Renda ${i + 1}`,
      id: crypto.randomUUID(),
    })),
  };
  const futuro: ConteudoFuturo = {
    transacoes: [...itens, ...comoTransacoes(regras, proximo)].map((t) => {
      const copia = converter(t);
      if (copia.data) copia.data = dataNoMes(copia.data, proximo);
      if (
        copia.parcelamento &&
        copia.parcelamento.parcelaAtual < copia.parcelamento.parcelaTotal
      ) {
        copia.parcelamento = {
          ...copia.parcelamento,
          parcelaAtual: copia.parcelamento.parcelaAtual + 1,
        };
      }
      return copia;
    }),
    ganhos: base.ganhos.map((g) => ({ ...g })),
  };
  return { base: structuredClone(base), futuro: structuredClone(futuro) };
}

function dataNoMes(data: string, mes: string): string {
  const [ano, m] = mes.split('-').map(Number);
  const dia = Math.min(
    Number(data.slice(8, 10)) || 1,
    new Date(Date.UTC(ano, m, 0)).getUTCDate()
  );
  return `${mes}-${String(dia).padStart(2, '0')}`;
}

export function referenciaMudou(estado: EstadoVisaoFutura): boolean {
  return (
    !!estado.planejamento &&
    (!estado.referencia ||
      estado.referencia.id !== estado.planejamento.referenciaId ||
      estado.referencia.atualizadoEm !== estado.planejamento.referenciaAtualizadaEm)
  );
}

const somar = (itens: { valor: number }[]) =>
  itens.reduce((s, t) => s + Math.round(t.valor * 100), 0) / 100;
export function calcularVisaoFutura(base: ConteudoFuturo, futuro: ConteudoFuturo) {
  const anteriores = base.transacoes.filter((t) => t.incluido);
  const previstos = futuro.transacoes.filter((t) => t.incluido);
  const gastosBase = somar(anteriores);
  const gastosFuturos = somar(previstos);
  const rendaBase = somar(base.ganhos);
  const rendaFutura = somar(futuro.ganhos);
  const economia = Math.round((gastosBase - gastosFuturos) * 100) / 100;
  return {
    gastosBase,
    gastosFuturos,
    rendaBase,
    rendaFutura,
    economia,
    fracao: gastosBase > 0 ? economia / gastosBase : null,
    saldoBase: base.ganhos.length
      ? Math.round((rendaBase - gastosBase) * 100) / 100
      : null,
    saldoFuturo: futuro.ganhos.length
      ? Math.round((rendaFutura - gastosFuturos) * 100) / 100
      : null,
    variacaoRenda: Math.round((rendaFutura - rendaBase) * 100) / 100,
    categorias: CATEGORIAS.map((categoria) => ({
      categoria,
      anterior: somar(anteriores.filter((t) => t.categoria === categoria)),
      futuro: somar(previstos.filter((t) => t.categoria === categoria)),
    })).filter((c) => c.anterior !== 0 || c.futuro !== 0),
  };
}

export function avisoDoGastoFuturo(
  gasto: GastoFuturo,
  base: ConteudoFuturo
): string | null {
  const original = base.transacoes.find((t) => t.id === gasto.id);
  if (
    original?.parcelamento &&
    original.parcelamento.parcelaAtual === original.parcelamento.parcelaTotal
  )
    return 'A última parcela foi no mês anterior. Revise se este gasto continua.';
  if (gasto.origem === 'estorno' || gasto.valor < 0)
    return 'Crédito copiado do mês anterior. Confira se vai se repetir.';
  return null;
}
