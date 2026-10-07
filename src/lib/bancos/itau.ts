import { converterValorBr, semAcento } from '../formato';
import { detectarParcelamento } from './nubank';
import type { FragmentoDaLinha, LinhaDoPdf } from '../pdf';
import type { ParserPdf, ResultadoExtracao, TransacaoExtraida } from './tipos';

/**
 * Parser da fatura do Itaú Pão de Açúcar (PDF).
 *
 * Formato: "DD/MM DESCRIÇÃO VALOR" — a data usa barra, não espaço.
 * Cada transação é seguida por uma linha de categoria/cidade (ex.:
 * "VESTUARIO.SAOPAULO") que o parser ignora.
 *
 * Os lançamentos vêm em duas colunas. Lida como linhas inteiras, cada linha
 * visual mistura um lançamento da esquerda com um subtotal ou cabeçalho da
 * direita, então a página é lida coluna por coluna (ver `lerPorColuna`). A
 * coluna da direita também traz "Compras parceladas - próximas faturas": as
 * parcelas (e anuidades) que vencem depois, que não são gasto deste mês.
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

// "DD/MM DESCRIÇÃO VALOR". A data começa a linha ou vem depois de um espaço,
// para não confundir a parcela colada na descrição ("F85F10/12") com uma data.
const LINHA_TRANSACAO = /(?:^|\s)(\d{2})\/(\d{2})\s+(.+?)\s+(\d{1,3}(?:\.\d{3})*,\d{2})\s*$/;

// Um fragmento que começa com "DD/MM" (e não "DD/MM/AAAA") marca uma coluna de lançamentos.
const FRAGMENTO_DE_DATA = /^\d{2}\/\d{2}(?:\s|$)/;

/** Distância horizontal mínima, em unidades do PDF, entre duas colunas de datas. */
const DISTANCIA_ENTRE_COLUNAS = 100;

/**
 * Quanto a divisão fica à esquerda das datas da segunda coluna. Há marcadores
 * (o "L" de "Total dos lançamentos") um pouco antes da data.
 */
const FOLGA_DA_DIVISAO = 12;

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

    // Dentro do bloco "Compras parceladas - próximas faturas": nada ali é deste mês.
    let emProximasFaturas = false;

    for (const texto of lerPorColuna(linhas)) {
      const linha = texto.trim();
      const normalizada = normalizar(linha);

      if (normalizada.startsWith('lancamentos:')) emProximasFaturas = false;
      if (normalizada.includes('totalparaproximasfaturas')) {
        emProximasFaturas = false;
        continue;
      }
      if (normalizada.includes('proximasfaturas')) {
        emProximasFaturas = true;
        continue;
      }
      if (emProximasFaturas) continue;

      if (linha === '' || ehRuido(linha) || LINHA_CATEGORIA.test(linha)) continue;

      const transacao = extrairTransacaoDaLinha(linha);

      if (!transacao) {
        // Guarda só o que tem cara de transação frustrada.
        if (/\d,\d{2}/.test(linha)) linhasIgnoradas.push(linha);
        continue;
      }

      const descricao = normalizar(transacao.descricao);
      const ehCredito =
        transacao.valor < 0 || TERMOS_DE_CREDITO.some((t) => descricao.includes(t));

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

/**
 * Devolve o texto da fatura na ordem de leitura: em cada página, toda a coluna
 * da esquerda e depois toda a da direita.
 *
 * As colunas são achadas pelas datas dos lançamentos: se numa página elas
 * aparecem em duas posições horizontais distantes, a divisão fica logo antes da
 * segunda. Página sem duas colunas (ou linha sem fragmentos) segue como está.
 */
function lerPorColuna(linhas: LinhaDoPdf[]): string[] {
  const paginas = new Map<number, LinhaDoPdf[]>();
  for (const linha of linhas) {
    paginas.set(linha.pagina, [...(paginas.get(linha.pagina) ?? []), linha]);
  }

  const textos: string[] = [];

  for (const linhasDaPagina of paginas.values()) {
    const divisao = acharDivisaoDeColunas(linhasDaPagina);

    if (divisao === null) {
      textos.push(...linhasDaPagina.map((l) => l.texto));
      continue;
    }

    const esquerda: string[] = [];
    const direita: string[] = [];

    for (const linha of linhasDaPagina) {
      if (!linha.fragmentos) {
        esquerda.push(linha.texto);
        continue;
      }
      const textoDaEsquerda = juntar(linha.fragmentos.filter((f) => f.x < divisao));
      const textoDaDireita = juntar(linha.fragmentos.filter((f) => f.x >= divisao));
      if (textoDaEsquerda) esquerda.push(textoDaEsquerda);
      if (textoDaDireita) direita.push(textoDaDireita);
    }

    textos.push(...esquerda, ...direita);
  }

  return textos;
}

function acharDivisaoDeColunas(linhas: LinhaDoPdf[]): number | null {
  const posicoesDasDatas = linhas
    .flatMap((l) => l.fragmentos ?? [])
    .filter((f) => FRAGMENTO_DE_DATA.test(f.texto))
    .map((f) => f.x);
  if (posicoesDasDatas.length === 0) return null;

  const primeira = Math.min(...posicoesDasDatas);
  const segundaColuna = posicoesDasDatas.filter((x) => x - primeira >= DISTANCIA_ENTRE_COLUNAS);
  if (segundaColuna.length < 2) return null;

  return Math.min(...segundaColuna) - FOLGA_DA_DIVISAO;
}

function juntar(fragmentos: FragmentoDaLinha[]): string {
  return fragmentos
    .map((f) => f.texto)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extrairTransacaoDaLinha(linha: string): TransacaoExtraida | null {
  const m = LINHA_TRANSACAO.exec(linha);
  if (!m) return null;

  const descricao = m[3].trim();
  const valor = converterValorBr(m[4]);
  if (valor === null || valor === 0) return null;
  if (descricao.length < 2) return null;

  return {
    descricao,
    valor,
    dia: Number(m[1]),
    mes: Number(m[2]),
    parcelamento: detectarParcelamento(descricao),
    linhaOriginal: linha,
  };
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
