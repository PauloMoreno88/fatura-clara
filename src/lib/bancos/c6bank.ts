import { converterValorBr, numeroDoMes, semAcento } from '../formato';
import { detectarParcelamento } from './nubank';
import type { LinhaDoPdf } from '../pdf';
import type { ParserPdf, ResultadoExtracao, TransacaoExtraida } from './tipos';

/**
 * Parser da fatura do C6 Bank (PDF).
 *
 * O layout é similar ao do Nubank: "DD mes DESCRIÇÃO VALOR", com algumas
 * diferenças — o valor não tem prefixo "R$" e o parcelamento usa o formato
 * "DESCRIÇÃO - Parcela X/Y".
 */

const BANCO = 'C6 Bank';

const MARCADORES = ['c6 bank', 'c6 carbon', 'banco c6', 'c6bank'];

const TERMOS_DE_CREDITO = [
  'inclusao de pagamento',
  'estorno',
  'devolucao',
  'credito na fatura',
  'pagamento recebido',
  'desconto',
];

const TERMOS_DE_RUIDO = [
  'subtotal deste cartao',
  'transacoes do cartao',
  'resumo da fatura',
  'total a pagar',
  'vencimento',
  'limite total',
  'limite disponivel',
  'compras nacionais',
  'compras internacionais',
  'anuidade diferenciada',
  'pagamento de fatura',
  'opcoes de pagamento',
  'melhor dia de compra',
  'saldo obrigacoes futuras',
  'valores creditados',
  'formas de pagamento',
  'recibo do pagador',
  'nosso numero',
  'pagamento minimo',
  'parcelamento contratado',
];

const MES_ABREVIADO = '(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)';
const VALOR = '(-?\\s*R?\\$?\\s*\\d{1,3}(?:\\.\\d{3})*,\\d{2}\\s*-?)';

const LINHA_COMPLETA = new RegExp(
  `^(\\d{1,2})\\s+${MES_ABREVIADO}\\s+(.+?)\\s+${VALOR}$`,
  'i'
);

export const parserC6BankPdf: ParserPdf = {
  nome: BANCO,

  tentarExtrair(linhas: LinhaDoPdf[]): ResultadoExtracao | null {
    const textos = linhas.map((l) => l.texto);

    if (!detectarC6Bank(textos)) return null;

    const transacoes: TransacaoExtraida[] = [];
    const creditos: TransacaoExtraida[] = [];
    const linhasIgnoradas: string[] = [];

    for (const texto of textos) {
      const linha = texto.trim();
      if (linha === '' || ehRuido(linha)) continue;

      const completa = LINHA_COMPLETA.exec(linha);
      if (completa) {
        const mes = numeroDoMes(completa[2]);
        const transacao = montarTransacao({
          descricaoBruta: completa[3],
          valorBruto: completa[4],
          dia: Number(completa[1]),
          mes: mes ?? undefined,
          linhaOriginal: linha,
        });
        if (transacao) {
          despachar(transacao, transacoes, creditos);
        } else {
          if (/\d,\d{2}/.test(linha)) linhasIgnoradas.push(linha);
        }
      } else if (/\d,\d{2}/.test(linha)) {
        linhasIgnoradas.push(linha);
      }
    }

    return {
      transacoes,
      creditos,
      linhasIgnoradas,
      competencia: detectarCompetencia(textos),
      banco: BANCO,
      pareceFatura: true,
    };
  },
};

function montarTransacao({
  descricaoBruta,
  valorBruto,
  dia,
  mes,
  linhaOriginal,
}: {
  descricaoBruta: string;
  valorBruto: string;
  dia?: number;
  mes?: number;
  linhaOriginal: string;
}): TransacaoExtraida | null {
  const valor = converterValorBr(valorBruto);
  if (valor === null || valor === 0) return null;

  const descricao = descricaoBruta.trim();
  if (descricao.length < 2 || /^[\d\s.,/-]+$/.test(descricao)) return null;

  return {
    descricao,
    valor,
    dia,
    mes,
    parcelamento: detectarParcelamento(descricao),
    linhaOriginal,
  };
}

function despachar(
  transacao: TransacaoExtraida,
  gastos: TransacaoExtraida[],
  creditos: TransacaoExtraida[]
): void {
  const normalizada = normalizar(transacao.descricao);
  const ehCredito =
    transacao.valor < 0 ||
    TERMOS_DE_CREDITO.some((t) => normalizada.includes(t)) ||
    normalizada.includes('estorno');

  if (ehCredito) creditos.push(transacao);
  else gastos.push(transacao);
}

function detectarC6Bank(linhas: string[]): boolean {
  const inicio = linhas.slice(0, 40).map(normalizar).join(' ');
  return MARCADORES.some((m) => inicio.includes(m));
}

function detectarCompetencia(linhas: string[]): string | undefined {
  // Tenta primeiro a linha de vencimento — mais confiável.
  for (const linha of linhas) {
    if (/venciment/i.test(linha)) {
      const m = /\b(\d{1,2})\/(\d{2})\/(\d{4})\b/.exec(linha);
      if (m) return `${m[3]}-${m[2]}`;
    }
  }
  // Fallback: primeira data no cabeçalho (evita datas de transação).
  for (const linha of linhas.slice(0, 30)) {
    const m = /\b(\d{1,2})\/(\d{2})\/(\d{4})\b/.exec(linha);
    if (m) return `${m[3]}-${m[2]}`;
  }
  return undefined;
}

function ehRuido(linha: string): boolean {
  const n = normalizar(linha);
  return TERMOS_DE_RUIDO.some((t) => n.includes(t));
}

function normalizar(texto: string): string {
  return semAcento(texto).toLowerCase().replace(/\s+/g, ' ').trim();
}
