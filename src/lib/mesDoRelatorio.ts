/**
 * Onde a pessoa escolhe o mês da fatura quando o app não consegue lê-lo.
 *
 * Regra: o mês de referência é um dado do resumo do relatório (ao lado de
 * "Total gasto" e "Transações"), então o seletor mora ali, e SÓ ali. As despesas
 * fixas e o "Salvar no histórico" apenas reutilizam a escolha.
 *
 *  - O mês veio da fatura                      → o resumo mostra o mês, sem seletor;
 *  - Sem mês e a pessoa está logada            → o resumo mostra o seletor;
 *  - Sem mês e sem login                       → nada: sem login não há despesas
 *    fixas nem histórico, então o mês não faz falta.
 */
export type LocalDoSeletorDeMes = 'nenhum' | 'resumo';

export function localDoSeletorDeMes(
  competencia: string | undefined,
  logado: boolean
): LocalDoSeletorDeMes {
  return !competencia && logado ? 'resumo' : 'nenhum';
}
