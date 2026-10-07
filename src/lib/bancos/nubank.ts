import { converterValorBr, numeroDoMes, semAcento } from '../formato';
import type { LinhaDoPdf } from '../pdf';
import type { ParserPdf, TransacaoExtraida, ResultadoExtracao } from './tipos';

/**
 * Parser determinístico da fatura do Nubank (PDF).
 *
 * Reconhece tanto o formato de linha completa ("14 JUN IFOOD R$ 45,90") quanto
 * o formato com data separada. Linhas de duas transações mescladas pelo extrator
 * de PDF (colunas adjacentes) são detectadas e divididas antes do parse.
 */

const MARCADORES_NUBANK = ['nubank', 'nu pagamentos', 'roxinho', 'nubank.com.br'];

const TERMOS_DE_CREDITO = [
  'pagamento recebido',
  'pagamento em',
  'estorno',
  'devolucao',
  'credito de',
  'saldo anterior',
  'desconto',
  'ajuste a credito',
];

const TERMOS_DE_RUIDO = [
  'total a pagar',
  'vencimento',
  'fatura fechada',
  'limite disponivel',
  'limite total',
  'saldo em aberto',
  'encargos',
  'juros',
  'iof',
  'linha digitavel',
  'codigo de barras',
  'central de atendimento',
  'ouvidoria',
  'sac',
  'pagina',
  'resumo da fatura',
  'transacoes de',
  // "Pagamentos -R$ X" é sub-total de seção que aparece em múltiplas páginas
  // antes do lançamento individual com data ("03 AGO Pagamento em...").
  'pagamentos',
  // Linhas de taxa de câmbio em transações internacionais ("Conversão: BRL...").
  'conversao:',
];

// Marcador que delimita o início da seção de transações reais no PDF do Nubank.
// As páginas anteriores contêm informações sobre pagamento e simulações com
// muitos valores monetários que seriam capturados erroneamente.
const INICIO_SECAO_TRANSACOES = /transacoes\s+de\b/i;

const MES_ABREVIADO = '(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)';
const VALOR = '(-?\\s*R?\\$?\\s*\\d{1,3}(?:\\.\\d{3})*,\\d{2}\\s*-?)';

const LINHA_COMPLETA = new RegExp(`^(\\d{1,2})\\s+${MES_ABREVIADO}\\s+(.+?)\\s+${VALOR}$`, 'i');
const DESCRICAO_E_VALOR = new RegExp(`^(.+?)\\s+${VALOR}$`, 'i');
const SO_DATA = new RegExp(`^(\\d{1,2})\\s+${MES_ABREVIADO}$`, 'i');

// Segunda data "DD MES" embutida na descrição = duas transações mescladas.
const SEGUNDA_DATA_NUBANK = new RegExp(`(\\d{1,2})\\s+${MES_ABREVIADO}\\s`, 'i');

export const parserNubankPdf: ParserPdf = {
  nome: 'Nubank',

  tentarExtrair(linhas: LinhaDoPdf[]): ResultadoExtracao | null {
    const resultado = extrairTransacoesNubank(linhas);
    if (!resultado.pareceFatura) return null;
    return resultado;
  },
};

export function extrairTransacoesNubank(linhas: LinhaDoPdf[]): ResultadoExtracao {
  const textos = linhas.map((linha) => linha.texto);

  // PDFs do Nubank têm várias páginas de alternativas de pagamento e simulações
  // antes das transações reais. O marcador "TRANSAÇÕES DE DD MES A DD MES"
  // delimita onde elas começam. Sem o marcador, processa tudo (formatos antigos).
  const indiceSecao = textos.findIndex((t) => INICIO_SECAO_TRANSACOES.test(normalizar(t)));
  const textosDeTransacao = indiceSecao >= 0 ? textos.slice(indiceSecao + 1) : textos;

  // Expande linhas com duas transações de colunas adjacentes mescladas pelo extrator de PDF.
  const textosExpandidos = textosDeTransacao.flatMap(expandirLinhaNubank);

  const transacoes: TransacaoExtraida[] = [];
  const creditos: TransacaoExtraida[] = [];
  const linhasIgnoradas: string[] = [];

  // Data "pendurada": quando a fatura põe a data numa linha e a transação na
  // seguinte, ela vale para as próximas transações até aparecer outra data.
  let dataCorrente: { dia: number; mes: number } | undefined;
  // Antes de ver a primeira data, linhas de "descrição + valor" sem data são
  // cabeçalhos de sub-conta (ex: "Paulo C A Moreno R$ 1.002,66") e devem ser
  // ignoradas. O flag vira true na primeira LINHA_COMPLETA ou SO_DATA.
  let primeiraDataVista = false;

  for (const texto of textosExpandidos) {
    const linha = texto.trim();
    if (linha === '') continue;

    if (ehRuido(linha)) continue;

    const apenasData = SO_DATA.exec(linha);
    if (apenasData) {
      const mes = numeroDoMes(apenasData[2]);
      if (mes) {
        dataCorrente = { dia: Number(apenasData[1]), mes };
        primeiraDataVista = true;
      }
      continue;
    }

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
        if (mes) {
          dataCorrente = { dia: Number(completa[1]), mes };
          primeiraDataVista = true;
        }
        despachar(transacao, transacoes, creditos);
      } else {
        linhasIgnoradas.push(linha);
      }
      continue;
    }

    const semData = DESCRICAO_E_VALOR.exec(linha);
    if (semData) {
      if (!primeiraDataVista) continue;
      const transacao = montarTransacao({
        descricaoBruta: semData[1],
        valorBruto: semData[2],
        dia: dataCorrente?.dia,
        mes: dataCorrente?.mes,
        linhaOriginal: linha,
      });

      if (transacao) {
        despachar(transacao, transacoes, creditos);
      } else {
        linhasIgnoradas.push(linha);
      }
      continue;
    }

    if (/\d,\d{2}/.test(linha)) linhasIgnoradas.push(linha);
  }

  return {
    transacoes,
    creditos,
    linhasIgnoradas,
    competencia: detectarCompetencia(textos),
    pareceFatura: detectarNubank(textos),
    banco: detectarNubank(textos) ? 'Nubank' : undefined,
  };
}

/**
 * Expande uma linha que pode conter duas transações de colunas adjacentes
 * mescladas pelo extrator de PDF.
 *
 * Quando a descrição capturada por LINHA_COMPLETA contém outra data "DD MES",
 * isso indica que a segunda transação está embutida. A linha é dividida nesse
 * ponto e cada segmento é processado recursivamente.
 */
function expandirLinhaNubank(linha: string): string[] {
  const m = LINHA_COMPLETA.exec(linha);
  if (!m) return [linha];

  const desc = m[3];
  const seg = SEGUNDA_DATA_NUBANK.exec(desc);
  if (!seg) return [linha];

  const descOffset = m[0].indexOf(m[3]);
  const posCorte = descOffset + seg.index;

  const sub1 = linha.substring(0, posCorte).trim();
  const sub2 = linha.substring(posCorte).trim();

  // Só divide se sub2 também for uma linha de transação completa e válida,
  // com uma descrição que contém pelo menos uma letra. Sem essas guardas:
  // — descrições com "N MES" acidental (ex: empresa com mês abreviado) geram split falso;
  // — linhas como "03 AGO Pagamento em 03 AGO −R$ 934,09" seriam partidas em
  //   "03 AGO Pagamento em" + "03 AGO −R$ 934,09", produzindo desc="−R$".
  const m2 = LINHA_COMPLETA.exec(sub2);
  // A descrição precisa ter ao menos 2 letras consecutivas (não apenas "−R$").
  if (!m2 || !/[A-Za-zÀ-ú]{2}/.test(m2[3])) return [linha];

  return [...expandirLinhaNubank(sub1), ...expandirLinhaNubank(sub2)];
}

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
    transacao.valor < 0 || TERMOS_DE_CREDITO.some((termo) => normalizada.includes(termo));

  if (ehCredito) {
    creditos.push(transacao);
  } else {
    gastos.push(transacao);
  }
}

/**
 * Detecta parcelamento na descrição.
 *
 * A forma explícita ("Parcela 3 de 10") é testada primeiro porque é
 * inequívoca. A forma curta ("3/10") usa limite conservador (≤ 12) para
 * não capturar datas de expiração de cartão como "12/24".
 */
export function detectarParcelamento(
  descricao: string
): { parcelaAtual: number; parcelaTotal: number } | undefined {
  const explicita = /\bparcela\s*(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})\b/i.exec(descricao);
  if (explicita) {
    return validarParcela(Number(explicita[1]), Number(explicita[2]));
  }

  // O número pode vir colado no nome ("CLUBE F85F10/12", "ANUIDADE
  // DIFERENCI12/12", no Itaú), mas não em outro número.
  const curta = /(?:^|\D)(\d{1,2})\s*\/\s*(\d{1,2})\s*$/.exec(descricao);
  if (curta) {
    const atual = Number(curta[1]);
    const total = Number(curta[2]);
    if (total >= 2 && total <= 12 && atual >= 1 && atual <= total) {
      return { parcelaAtual: atual, parcelaTotal: total };
    }
  }

  return undefined;
}

function validarParcela(
  atual: number,
  total: number
): { parcelaAtual: number; parcelaTotal: number } | undefined {
  const plausivel = total >= 2 && total <= 36 && atual >= 1 && atual <= total;
  return plausivel ? { parcelaAtual: atual, parcelaTotal: total } : undefined;
}

function detectarCompetencia(linhas: string[]): string | undefined {
  for (const linha of linhas) {
    const normalizada = normalizar(linha);

    const porExtenso =
      /fatura de ([a-z]{3,9})(?:\s+de)?\s+(\d{4})/.exec(normalizada) ??
      /vencimento[:\s]+\d{1,2}\s+([a-z]{3,9})\s+(\d{4})/.exec(normalizada);

    if (porExtenso) {
      const mes = numeroDoMes(porExtenso[1]);
      if (mes) return `${porExtenso[2]}-${String(mes).padStart(2, '0')}`;
    }

    const numerica = /\b\d{1,2}\/(\d{2})\/(\d{4})\b/.exec(normalizada);
    if (numerica) return `${numerica[2]}-${numerica[1]}`;
  }

  return undefined;
}

function detectarNubank(linhas: string[]): boolean {
  const inicio = linhas.slice(0, 120).map(normalizar).join(' ');
  return MARCADORES_NUBANK.some((marcador) => inicio.includes(marcador));
}

function ehRuido(linha: string): boolean {
  const normalizada = normalizar(linha);
  return TERMOS_DE_RUIDO.some((termo) => normalizada.includes(termo));
}

function normalizar(texto: string): string {
  return semAcento(texto).toLowerCase().replace(/\s+/g, ' ').trim();
}
