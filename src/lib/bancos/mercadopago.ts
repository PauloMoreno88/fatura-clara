import { converterValorBr, semAcento } from '../formato';
import type { LinhaDoPdf } from '../pdf';
import type { ParserPdf, ResultadoExtracao, TransacaoExtraida } from './tipos';

/**
 * Parser da fatura do Mercado Pago (PDF).
 *
 * Formato da seção "Detalhes de consumo":
 *   "DD/MM DESCRIÇÃO [Parcela X de Y] R$ VALOR"
 */

const BANCO = 'Mercado Pago';

const MARCADORES = ['mercado pago', 'mercadopago'];

const TERMOS_DE_CREDITO = ['estorno', 'devolucao', 'credito', 'desconto', 'pagamento'];

// "05/09 DESCRICAO Parcela 12 de 21 R$ 185,06"
// "30/08 DESCRICAO R$ 46,34"
const LINHA_TRANSACAO =
  /^(\d{2})\/(\d{2})\s+(.+?)\s+R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})\s*$/i;

// Detecta parcelamento na forma "Parcela X de Y" (pode estar na descrição).
const PARCELA_MERCADOPAGO = /\bparcela\s+(\d{1,2})\s+de\s+(\d{1,2})\b/i;

export const parserMercadoPagoPdf: ParserPdf = {
  nome: BANCO,

  tentarExtrair(linhas: LinhaDoPdf[]): ResultadoExtracao | null {
    const textos = linhas.map((l) => l.texto);

    if (!detectarMercadoPago(textos)) return null;

    const transacoes: TransacaoExtraida[] = [];
    const creditos: TransacaoExtraida[] = [];
    const linhasIgnoradas: string[] = [];

    for (const texto of textos) {
      const linha = texto.trim();
      if (linha === '' || normalizar(linha) === 'total') continue;

      const m = LINHA_TRANSACAO.exec(linha);
      if (!m) {
        if (/R\$\s*\d/.test(linha) && /^\d{2}\/\d{2}/.test(linha))
          linhasIgnoradas.push(linha);
        continue;
      }

      const dia = Number(m[1]);
      const mes = Number(m[2]);
      const descricaoComParcela = m[3].trim();
      const valor = converterValorBr(m[4]);

      if (valor === null || valor === 0) continue;

      // Extrai parcelamento da descrição e remove o trecho do nome.
      const parcelaMatch = PARCELA_MERCADOPAGO.exec(descricaoComParcela);
      const parcelamento = parcelaMatch
        ? validarParcela(Number(parcelaMatch[1]), Number(parcelaMatch[2]))
        : undefined;

      const descricao = parcelaMatch
        ? descricaoComParcela.replace(PARCELA_MERCADOPAGO, '').trim().replace(/\s+$/, '')
        : descricaoComParcela;

      const transacao: TransacaoExtraida = {
        descricao,
        valor,
        dia,
        mes,
        parcelamento,
        linhaOriginal: linha,
      };

      const normalizada = normalizar(descricao);
      const ehCredito =
        valor < 0 || TERMOS_DE_CREDITO.some((t) => normalizada.includes(t));

      if (ehCredito) creditos.push(transacao);
      else transacoes.push(transacao);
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

function validarParcela(
  atual: number,
  total: number
): { parcelaAtual: number; parcelaTotal: number } | undefined {
  return total >= 2 && total <= 36 && atual >= 1 && atual <= total
    ? { parcelaAtual: atual, parcelaTotal: total }
    : undefined;
}

function detectarMercadoPago(linhas: string[]): boolean {
  const normalizadas = linhas.map(normalizar);

  // Fatura com saldo a pagar: o nome aparece logo no começo ("Pague sua fatura pelo app Mercado Pago").
  const amostra = normalizadas.slice(0, 30).join(' ');
  if (MARCADORES.some((m) => amostra.includes(m))) return true;

  // Fatura já paga ou sem saldo ("Você não tem gastos pendentes"): esse bloco some, e o nome só
  // aparece nos textos legais, bem abaixo. Então aceitamos o documento inteiro, mas só se ele
  // trouxer a estrutura própria da fatura do Mercado Pago. A estrutura evita confundir com outro
  // documento que apenas cite o nome (por exemplo, o extrato de outro banco com uma compra lá).
  const mencionaAMarca = normalizadas.some((l) => MARCADORES.some((m) => l.includes(m)));
  const temDetalhesDeConsumo = normalizadas.some((l) => l === 'detalhes de consumo');
  const temCabecalhoDaTabela = normalizadas.some((l) => l === 'data movimentacoes valor em r$');
  return mencionaAMarca && temDetalhesDeConsumo && temCabecalhoDaTabela;
}

function detectarCompetencia(linhas: string[]): string | undefined {
  for (const linha of linhas) {
    // "Vence em 10/09/2026" — procura só a linha de vencimento explícita.
    const m = /vence\s*(?:em)?\s*(\d{2})\/(\d{2})\/(\d{4})/i.exec(linha);
    if (m) return `${m[3]}-${m[2]}`;
  }

  // "Vencimento: 13/10/2026" (repetido no topo de cada página). No PDF o "Vence em" do resumo vem
  // numa linha e a data na seguinte, então o padrão acima não pega; a fatura "de outubro" vence em
  // outubro, e é esse o mês de referência.
  for (const linha of linhas) {
    const m = /^vencimento:?\s*(\d{2})\/(\d{2})\/(\d{4})\b/i.exec(linha.trim());
    if (m) return `${m[3]}-${m[2]}`;
  }
  return undefined;
}

function normalizar(texto: string): string {
  return semAcento(texto).toLowerCase().replace(/\s+/g, ' ').trim();
}
