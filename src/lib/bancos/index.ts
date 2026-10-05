import type { LinhaDoPdf } from '../pdf';
import { parserNubankPdf } from './nubank';
import { parserC6BankPdf } from './c6bank';
import { parserItauPdf } from './itau';
import { parserMercadoPagoPdf } from './mercadopago';
import { parserNubankCsv } from './nubank-csv';
import { parserC6BankCsv } from './c6bank-csv';
import type { ResultadoExtracao, ParserPdf, ParserCsv } from './tipos';

export type { ResultadoExtracao, TransacaoExtraida } from './tipos';

/** Parsers de PDF, na ordem de tentativa. */
const PARSERS_PDF: ParserPdf[] = [
  parserNubankPdf,
  parserC6BankPdf,
  parserItauPdf,
  parserMercadoPagoPdf,
];

/** Parsers de CSV, na ordem de tentativa. */
const PARSERS_CSV: ParserCsv[] = [
  parserNubankCsv,
  parserC6BankCsv,
];

/**
 * Tenta extrair transações de um PDF já convertido em linhas.
 * Retorna o primeiro resultado bem-sucedido, ou null se nenhum parser reconhecer.
 */
export function extrairDoPdf(linhas: LinhaDoPdf[]): ResultadoExtracao | null {
  for (const parser of PARSERS_PDF) {
    const resultado = parser.tentarExtrair(linhas);
    if (resultado !== null) return resultado;
  }
  return null;
}

/**
 * Tenta extrair transações de um CSV (texto bruto).
 * Retorna o primeiro resultado bem-sucedido, ou null se nenhum parser reconhecer.
 */
export function extrairDoCsv(conteudo: string): ResultadoExtracao | null {
  for (const parser of PARSERS_CSV) {
    const resultado = parser.tentarExtrair(conteudo);
    if (resultado !== null) return resultado;
  }
  return null;
}

/**
 * Bancos suportados com os formatos disponíveis.
 * Usado na tela inicial para informar o usuário.
 */
export const BANCOS_SUPORTADOS = [
  { nome: 'Nubank', formatos: ['PDF', 'CSV'] as const },
  { nome: 'C6 Bank', formatos: ['PDF', 'CSV'] as const },
  { nome: 'Itaú Pão de Açúcar', formatos: ['PDF'] as const },
  { nome: 'Mercado Pago', formatos: ['PDF'] as const },
] as const;
