import { converterValorBr } from '../formato';
import { detectarParcelamento } from './nubank';
import type { ParserCsv, ResultadoExtracao, TransacaoExtraida } from './tipos';

/**
 * Parser do CSV exportado pelo Nubank.
 *
 * Formato: "date,title,amount"
 * date   → YYYY-MM-DD
 * title  → descrição da transação
 * amount → "9,94" ou "- 1.002,66" (ponto de milhar, vírgula decimal, aspas)
 */

const CABECALHO_ESPERADO = 'date,title,amount';

const TERMOS_DE_CREDITO = [
  'pagamento recebido',
  'pagamento em',
  'estorno',
  'devolucao',
  'credito de',
  'saldo anterior',
  'desconto',
];

export const parserNubankCsv: ParserCsv = {
  nome: 'Nubank',

  tentarExtrair(conteudo: string): ResultadoExtracao | null {
    const linhas = conteudo.trim().split(/\r?\n/);
    if (linhas.length < 2) return null;

    const cabecalho = linhas[0].trim().toLowerCase();
    if (!cabecalho.startsWith(CABECALHO_ESPERADO)) return null;

    const transacoes: TransacaoExtraida[] = [];
    const creditos: TransacaoExtraida[] = [];
    const linhasIgnoradas: string[] = [];

    for (const linha of linhas.slice(1)) {
      if (linha.trim() === '') continue;

      const campos = parsearLinhaCsv(linha);
      if (campos.length < 3) {
        linhasIgnoradas.push(linha);
        continue;
      }

      const [dataStr, titulo, quantiaStr] = campos;

      const valor = converterValorBr(quantiaStr);
      if (valor === null) {
        linhasIgnoradas.push(linha);
        continue;
      }

      const descricao = titulo.trim();
      if (descricao.length < 2) continue;

      // "2026-09-19" → dia=19, mes=9
      const partes = dataStr.trim().split('-');
      const dia = partes[2] ? Number(partes[2]) : undefined;
      const mes = partes[1] ? Number(partes[1]) : undefined;

      const transacao: TransacaoExtraida = {
        descricao,
        valor: Math.abs(valor),
        dia: dia && !isNaN(dia) ? dia : undefined,
        mes: mes && !isNaN(mes) ? mes : undefined,
        parcelamento: detectarParcelamento(descricao),
        linhaOriginal: linha,
      };

      const normalizada = descricao.toLowerCase();
      const ehCredito =
        valor < 0 ||
        TERMOS_DE_CREDITO.some((t) => normalizada.includes(t));

      if (ehCredito) creditos.push(transacao);
      else transacoes.push(transacao);
    }

    // Detecta competência pelo mês mais frequente nas transações.
    const competencia = detectarCompetencia(transacoes);

    return {
      transacoes,
      creditos,
      linhasIgnoradas,
      competencia,
      banco: 'Nubank',
      pareceFatura: true,
    };
  },
};

/**
 * Parseia uma linha de CSV com suporte a campos entre aspas que contêm
 * vírgulas — o formato que o Nubank usa para valores monetários.
 */
function parsearLinhaCsv(linha: string): string[] {
  const campos: string[] = [];
  let atual = '';
  let dentroDeAspas = false;

  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (ch === '"') {
      dentroDeAspas = !dentroDeAspas;
    } else if (ch === ',' && !dentroDeAspas) {
      campos.push(atual);
      atual = '';
    } else {
      atual += ch;
    }
  }
  campos.push(atual);
  return campos;
}

function detectarCompetencia(transacoes: TransacaoExtraida[]): string | undefined {
  if (transacoes.length === 0) return undefined;

  // Usa o YYYY-MM mais frequente — evita pegar mês errado quando o CSV começa
  // com transações de dezembro numa fatura majoritariamente de janeiro.
  const contagem = new Map<string, number>();
  for (const t of transacoes) {
    const partes = t.linhaOriginal.split(',')[0]?.trim().split('-');
    if (partes && partes[0] && partes[1] && partes[1].length === 2) {
      const chave = `${partes[0]}-${partes[1]}`;
      contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
    }
  }

  let melhorChave: string | undefined;
  let melhorContagem = 0;
  for (const [chave, cnt] of contagem) {
    if (cnt > melhorContagem) {
      melhorContagem = cnt;
      melhorChave = chave;
    }
  }

  return melhorChave;
}
