import { semAcento } from '../formato';
import type { ParserCsv, ResultadoExtracao, TransacaoExtraida } from './tipos';

/**
 * Parser do CSV exportado pelo C6 Bank.
 *
 * Separador: ponto-e-vírgula.
 * Colunas:   Data de Compra ; Nome no Cartão ; Final do Cartão ; Categoria ;
 *            Descrição ; Parcela ; Valor (em US$) ; Cotação (em R$) ; Valor (em R$)
 *
 * Parcelamento: coluna "Parcela" usa abreviação de mês para o total.
 * Ex.: "09/out" = parcela 9 de 10 (outubro = 10º mês).
 * "Única" = parcela única, sem parcelamento.
 */

const CABECALHO_ESPERADO = 'data de compra';

const TERMOS_DE_CREDITO = [
  'inclusao de pagamento',
  'estorno',
  'devolucao',
  'credito',
  'desconto',
  'pagamento',
];

// Mês abreviado → número (para decodificar o campo Parcela do C6).
const MES_PARA_NUMERO: Record<string, number> = {
  jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6,
  jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12,
};

export const parserC6BankCsv: ParserCsv = {
  nome: 'C6 Bank',

  tentarExtrair(conteudo: string): ResultadoExtracao | null {
    const linhas = conteudo.trim().split(/\r?\n/);
    if (linhas.length < 2) return null;

    const cabecalho = normalizar(linhas[0]);
    if (!cabecalho.includes(CABECALHO_ESPERADO)) return null;

    const transacoes: TransacaoExtraida[] = [];
    const creditos: TransacaoExtraida[] = [];
    const linhasIgnoradas: string[] = [];

    for (const linha of linhas.slice(1)) {
      if (linha.trim() === '') continue;

      // Separador é ponto-e-vírgula; não há campos entre aspas com ';' dentro.
      const campos = linha.split(';');
      if (campos.length < 9) {
        linhasIgnoradas.push(linha);
        continue;
      }

      const dataStr = campos[0].trim();       // "18/12/2025"
      const descricao = campos[4].trim();      // "TROCAFY     *TROCAFY"
      const parcelaStr = campos[5].trim();     // "09/out" | "Única"
      const valorStr = campos[8].trim();       // "494.94" (ponto decimal)

      // Valor com ponto decimal (formato diferente do CSV do Nubank).
      const valor = Number(valorStr);
      if (!isNaN(valor) && valor === 0) continue;
      if (isNaN(valor)) {
        linhasIgnoradas.push(linha);
        continue;
      }

      if (descricao.length < 2) continue;

      // Data "DD/MM/YYYY"
      const partesData = dataStr.split('/');
      const dia = partesData[0] ? Number(partesData[0]) : undefined;
      const mes = partesData[1] ? Number(partesData[1]) : undefined;

      const parcelamento = decodificarParcela(parcelaStr);

      const transacao: TransacaoExtraida = {
        descricao: descricao.replace(/\s+/g, ' '),
        valor: Math.abs(valor),
        dia: dia && !isNaN(dia) ? dia : undefined,
        mes: mes && !isNaN(mes) ? mes : undefined,
        parcelamento,
        linhaOriginal: linha,
      };

      const normalizada = normalizar(descricao);
      const ehCredito =
        valor < 0 ||
        TERMOS_DE_CREDITO.some((t) => normalizada.includes(t));

      if (ehCredito) creditos.push(transacao);
      else transacoes.push(transacao);
    }

    return {
      transacoes,
      creditos,
      linhasIgnoradas,
      competencia: detectarCompetencia(transacoes),
      banco: 'C6 Bank',
      pareceFatura: true,
    };
  },
};

/**
 * Decodifica o campo "Parcela" do CSV do C6 Bank.
 *
 * "09/out" → parcela 9 de 10 ("out" = outubro = 10)
 * "Única"  → undefined (parcela única, sem parcelamento)
 */
function decodificarParcela(
  texto: string
): { parcelaAtual: number; parcelaTotal: number } | undefined {
  const limpo = normalizar(texto);
  if (!limpo || limpo === 'unica') return undefined;

  const m = /^(\d{1,2})\/([a-z]{3})$/.exec(limpo);
  if (!m) return undefined;

  const atual = Number(m[1]);
  const total = MES_PARA_NUMERO[m[2]];
  if (!total) return undefined;

  const plausivel = total >= 2 && total <= 36 && atual >= 1 && atual <= total;
  return plausivel ? { parcelaAtual: atual, parcelaTotal: total } : undefined;
}

function detectarCompetencia(transacoes: TransacaoExtraida[]): string | undefined {
  if (transacoes.length === 0) return undefined;

  // Pega o ano do campo original e o mês da transação mais recente.
  // O linhaOriginal começa com "DD/MM/YYYY".
  const primeira = transacoes[0];
  const partes = primeira.linhaOriginal.split(';')[0]?.trim().split('/');
  if (partes && partes[1] && partes[2]) {
    const mes = partes[1].padStart(2, '0');
    return `${partes[2]}-${mes}`;
  }
  return undefined;
}

function normalizar(texto: string): string {
  return semAcento(texto).toLowerCase().trim();
}
