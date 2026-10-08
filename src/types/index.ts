/**
 * Modelos de dados do Spybank.
 *
 * IMPORTANTE: nada aqui é persistido. Estes tipos descrevem apenas o que vive
 * em memória durante a sessão do usuário e desaparece ao fechar a aba.
 */

/** Categorias fixas do MVP. Toda transação recebe exatamente uma delas. */
export const CATEGORIAS = [
  'Alimentação',
  'Mercado',
  'Transporte',
  'Saúde',
  'Lazer',
  'Assinaturas',
  'Casa/Moradia',
  'Educação',
  'Vestuário',
  'Compras/Varejo',
  'Serviços',
  'Outros',
] as const;

export type Categoria = (typeof CATEGORIAS)[number];

export interface Transacao {
  id: string; // gerado no cliente
  descricao: string;
  valor: number; // em reais (número, não string)
  data?: string; // ISO, se disponível na fatura
  /** Banco da fatura de onde veio o gasto (ex.: 'Nubank'). Ausente em gastos manuais e despesas fixas. */
  banco?: string;
  categoria: Categoria;
  /** Nome de quem usou o cartão e deve este valor. Ausente = gasto da própria pessoa. */
  cobrarDe?: string;
  /** `fixa` = despesa fixa do mês, só exibida; nunca é salva junto com a fatura. */
  origem: 'fatura' | 'manual' | 'estorno' | 'fixa';
  /** Gasto manual já pago (caixa em "Pagamentos do mês"). A fatura de um banco usa `Relatorio.bancosPagos`. */
  pago?: boolean;
  parcelamento?: {
    parcelaAtual: number;
    parcelaTotal: number;
  };
}

export interface Ganho {
  descricao: string;
  valor: number;
}

export interface Relatorio {
  competencia?: string; // ex.: "2026-07"
  totalGasto: number;
  transacoes: Transacao[];
  ganhos: Ganho[]; // opcional; preenchido pela pessoa
  /** Bancos da fatura que a pessoa já pagou (nomes iguais ao `banco` das transações). */
  bancosPagos?: string[];
  /** Pessoas da lista "Cobrar pessoas" que já pagaram o que deviam. */
  cobrancasRecebidas?: string[];
  saldo?: number; // ganhos - gastos, se ganhos informados
  /**
   * Só em relatório aberto do histórico: o mês já está salvo e este é o resumo em texto dele
   * (vazio se ainda não foi gerado). Fica fora do "Salvar no histórico".
   */
  resumoMensal?: { texto?: string; geradoEm?: string };
}
