import { converterValorBr, semAcento } from '../formato';
import { detectarParcelamento } from './nubank';
import type { LinhaDoPdf } from '../pdf';
import type { ParserPdf, ResultadoExtracao, TransacaoExtraida } from './tipos';

/**
 * Parser da fatura do Itaú Pão de Açúcar (PDF).
 *
 * Formato: "DD/MM DESCRIÇÃO VALOR" — a data usa barra, não espaço.
 * Cada transação é seguida por uma linha de categoria/cidade (ex.:
 * "VESTUARIO.SAOPAULO") que o parser ignora.
 */

const BANCO = 'Itaú Pão de Açúcar';

const MARCADORES = ['itau', 'financeira itau', 'banco itau', 'itaucard'];

const TERMOS_DE_CREDITO = [
  'estorno',
  'devolucao',
  'credito',
  'pagamento',
  'desconto',
];

// "DD/MM DESCRIÇÃO VALOR" — a data pode aparecer precedida por texto (ex.:
// cabeçalho do cartão colado na mesma linha pelo extrator de PDF).
const LINHA_TRANSACAO = /(\d{2})\/(\d{2})\s+(.+?)\s+(\d{1,3}(?:\.\d{3})*,\d{2})\s*$/;

// Linha de categoria que segue cada transação — descartada.
const LINHA_CATEGORIA = /^[A-ZÁÀÃÂÉÊÍÓÕÔÚÇ /]+\.[A-Za-záàãâéêíóõôúçÁÀÃÂÉÊÍÓÕÔÚÇ]+\s*$/;

// Linhas de subtotal e cabeçalho que têm valor mas não são transação.
const TERMOS_DE_RUIDO = [
  'lancamentosnocartao',
  'lancamentos:',
  'totaldoslancamentos',
  'titular',
  'data estabelecimento',
  'continuacao',
  'continua',
  'comprasparceladas',
  'proximafatura',
  'demaisfaturas',
  'totalparaproximasfaturas',
  'limites',
  'limitedecredito',
  'previsaodoproximo',
];

export const parserItauPdf: ParserPdf = {
  nome: BANCO,

  tentarExtrair(linhas: LinhaDoPdf[]): ResultadoExtracao | null {
    const textos = linhas.map((l) => l.texto);

    if (!detectarItau(textos)) return null;

    const transacoes: TransacaoExtraida[] = [];
    const creditos: TransacaoExtraida[] = [];
    const linhasIgnoradas: string[] = [];

    for (const texto of textos) {
      const linha = texto.trim();
      if (linha === '' || ehRuido(linha) || LINHA_CATEGORIA.test(linha)) continue;

      const extraidas = extrairTransacoesDaLinha(linha);

      if (extraidas.length === 0) {
        // Guarda só o que tem cara de transação frustrada.
        if (/\d,\d{2}/.test(linha) && !ehRuido(linha)) linhasIgnoradas.push(linha);
        continue;
      }

      for (const transacao of extraidas) {
        const normalizada = normalizar(transacao.descricao);
        const ehCredito =
          transacao.valor < 0 || TERMOS_DE_CREDITO.some((t) => normalizada.includes(t));

        if (ehCredito) creditos.push(transacao);
        else transacoes.push(transacao);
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

/**
 * Extrai uma ou mais transações de uma linha de texto.
 *
 * Quando o extrator de PDF mescla duas transações de colunas adjacentes numa
 * única linha (ex.: "08/05 Amazon 10,00 29/08 SHOPEE 456,78"), a descrição
 * capturada pelo regex contém outro padrão DD/MM — sinal de que há uma segunda
 * transação embutida. Nesse caso a linha é dividida nesse ponto e cada segmento
 * é processado independentemente, de forma recursiva.
 */
function extrairTransacoesDaLinha(linha: string): TransacaoExtraida[] {
  const m = LINHA_TRANSACAO.exec(linha);
  if (!m) return [];

  const descricao = m[3].trim();

  // Segunda data DD/MM embutida na descrição = linha com duas transações mescladas.
  const segundaData = /\d{2}\/\d{2}\s/.exec(descricao);
  if (segundaData) {
    const descInicioNoMatch = m[0].indexOf(m[3]);
    const descInicioNaLinha = m.index + descInicioNoMatch;
    const posCorte = descInicioNaLinha + segundaData.index;

    const sub1 = linha.substring(m.index, posCorte).trim();
    const sub2 = linha.substring(posCorte).trim();

    return [...extrairTransacoesDaLinha(sub1), ...extrairTransacoesDaLinha(sub2)];
  }

  const valor = converterValorBr(m[4]);
  if (valor === null || valor === 0) return [];
  if (descricao.length < 2) return [];

  return [
    {
      descricao,
      valor,
      dia: Number(m[1]),
      mes: Number(m[2]),
      parcelamento: detectarParcelamento(descricao),
      linhaOriginal: linha,
    },
  ];
}

function detectarItau(linhas: string[]): boolean {
  const amostra = linhas.slice(0, 60).map(normalizar).join(' ');
  return MARCADORES.some((m) => amostra.includes(m));
}

function detectarCompetencia(linhas: string[]): string | undefined {
  for (const linha of linhas) {
    // "vencimento DD/MM/YYYY" ou "06/09/2026" isolado
    const m =
      /venciment\w*\s*[:\s]*(\d{2})\/(\d{2})\/(\d{4})/i.exec(linha) ??
      /\b(\d{2})\/(\d{2})\/(\d{4})\b/.exec(linha);
    if (m) return `${m[3]}-${m[2]}`;
  }
  return undefined;
}

function ehRuido(linha: string): boolean {
  const n = normalizar(linha);
  return TERMOS_DE_RUIDO.some((t) => n.includes(t));
}

function normalizar(texto: string): string {
  return semAcento(texto).toLowerCase().replace(/\s+/g, '').trim();
}
