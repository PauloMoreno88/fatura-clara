import type { Categoria, Relatorio, Transacao } from '../types';

/**
 * Edições do relatório, TODAS em memória (seção 5, passo 6).
 *
 * São funções puras: recebem um relatório e devolvem um novo, sem mutar o
 * original — o React troca a referência e re-renderiza. Nada é persistido nem
 * reenviado ao servidor; as correções da pessoa valem só para esta sessão.
 */

/** Recalcula o total a partir das transações (fonte única da verdade). */
function comTotalAtualizado(relatorio: Relatorio, transacoes: Transacao[]): Relatorio {
  return {
    ...relatorio,
    transacoes,
    totalGasto: transacoes.reduce((soma, t) => soma + t.valor, 0),
  };
}

/** Troca a categoria de uma transação (recategorização inline). */
export function recategorizar(
  relatorio: Relatorio,
  id: string,
  categoria: Categoria
): Relatorio {
  const transacoes = relatorio.transacoes.map((t) =>
    t.id === id ? { ...t, categoria } : t
  );
  // O total não muda, mas manter o caminho único simplifica o código.
  return comTotalAtualizado(relatorio, transacoes);
}

export interface NovoGastoManual {
  descricao: string;
  valor: number;
  categoria: Categoria;
}

/** Adiciona um gasto informado manualmente pela pessoa. */
export function adicionarGasto(relatorio: Relatorio, novo: NovoGastoManual): Relatorio {
  const transacao: Transacao = {
    id: crypto.randomUUID(),
    descricao: novo.descricao.trim(),
    valor: novo.valor,
    categoria: novo.categoria,
    origem: 'manual',
  };
  return comTotalAtualizado(relatorio, [...relatorio.transacoes, transacao]);
}

/** Remove uma transação (útil para desfazer um gasto manual). */
export function removerTransacao(relatorio: Relatorio, id: string): Relatorio {
  return comTotalAtualizado(
    relatorio,
    relatorio.transacoes.filter((t) => t.id !== id)
  );
}

/**
 * Define (ou limpa) a renda do mês. Guardamos como um único ganho "Renda";
 * `null` ou zero limpa, e o saldo/percentual comprometido voltam a sumir.
 */
export function definirRenda(relatorio: Relatorio, valor: number | null): Relatorio {
  const ganhos = valor && valor > 0 ? [{ descricao: 'Renda do mês', valor }] : [];
  return { ...relatorio, ganhos };
}
