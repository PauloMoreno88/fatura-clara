import type { LinhaDoPdf } from '../pdf';

/** Uma transação como saiu da fatura, ainda sem categoria. */
export interface TransacaoExtraida {
  descricao: string;
  valor: number;
  dia?: number;
  mes?: number;
  parcelamento?: { parcelaAtual: number; parcelaTotal: number };
  /** A linha original, para conferência na tela de depuração. */
  linhaOriginal: string;
}

export interface ResultadoExtracao {
  transacoes: TransacaoExtraida[];
  /** Lançamentos que não são gasto: pagamentos, estornos, créditos. */
  creditos: TransacaoExtraida[];
  /** Linhas que pareciam transação mas não foram interpretadas. */
  linhasIgnoradas: string[];
  competencia?: string;
  /** Banco identificado, ex.: 'Nubank', 'C6 Bank'. */
  banco?: string;
  /** Indício de que o arquivo é mesmo uma fatura reconhecida. */
  pareceFatura: boolean;
}

/** Contrato de um parser de PDF. Retorna null quando não reconhece o banco. */
export interface ParserPdf {
  nome: string;
  tentarExtrair(linhas: LinhaDoPdf[]): ResultadoExtracao | null;
}

/** Contrato de um parser de CSV. Recebe o texto bruto do arquivo. */
export interface ParserCsv {
  nome: string;
  tentarExtrair(conteudo: string): ResultadoExtracao | null;
}
