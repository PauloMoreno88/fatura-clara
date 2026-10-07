import { z } from 'zod';

import { CATEGORIAS } from '../src/types';

/** Validação das despesas fixas. Lógica pura, testável sem Worker nem banco. */

export const MAX_DESPESAS_FIXAS = 100;

const mesSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const despesaFixaEntradaSchema = z
  .object({
    descricao: z.string().trim().min(1).max(100),
    // Positivo: despesa fixa é um gasto recorrente (valor zero não faz sentido).
    valor: z.number().finite().gt(0).max(1e9),
    categoria: z.enum(CATEGORIAS),
    inicioMes: mesSchema,
    fimMes: mesSchema.nullable().default(null),
  })
  .refine((d) => d.fimMes === null || d.fimMes >= d.inicioMes, {
    message: 'fimMes antes de inicioMes',
    path: ['fimMes'],
  });

export type DespesaFixaEntrada = z.infer<typeof despesaFixaEntradaSchema>;

/** PATCH só encerra (ou reabre) a despesa; mudar valor = encerrar e cadastrar outra. */
export const despesaFixaAtualizacaoSchema = z.object({ fimMes: mesSchema.nullable() });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function idValido(texto: unknown): texto is string {
  return typeof texto === 'string' && UUID.test(texto);
}

/** Marca (ou desmarca) uma despesa fixa como paga em um mês. */
export const pagamentoFixaSchema = z.object({
  despesaId: z.string().refine(idValido),
  mes: mesSchema,
  pago: z.boolean(),
});

export function mesDePagamentoValido(texto: unknown): texto is string {
  return typeof texto === 'string' && mesSchema.safeParse(texto).success;
}
