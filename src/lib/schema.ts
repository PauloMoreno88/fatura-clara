import { z } from 'zod';

import { CATEGORIAS } from '../types';

/**
 * Validação com Zod da resposta do endpoint (seções 5 e 6 da especificação).
 *
 * A regra é: o modelo NUNCA controla a estrutura. Mesmo com o `responseSchema`
 * do Gemini prendendo a saída, validamos de novo aqui antes de renderizar. Se
 * não bater no schema, tratamos como erro em vez de confiar.
 */

/** Aceita apenas uma das 12 categorias fixas; qualquer outra coisa é inválida. */
export const categoriaSchema = z.enum(CATEGORIAS);

/** O contrato do endpoint: `{ categorias: Categoria[] }`. */
export const respostaCategorizacaoSchema = z.object({
  categorias: z.array(categoriaSchema),
});

export type RespostaCategorizacao = z.infer<typeof respostaCategorizacaoSchema>;
