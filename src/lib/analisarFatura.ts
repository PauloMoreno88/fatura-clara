import { removerPiiDasLinhas } from './pii';
import { extrairDoPdf, extrairDoCsv } from './bancos';
import type { LinhaDoPdf } from './pdf';
import type { ResultadoExtracao } from './bancos';

export type { ResultadoExtracao };

/**
 * Resultado de uma fatura analisada com sucesso.
 */
export interface AnaliseDaFatura {
  extracao: ResultadoExtracao;
  /** Linhas já sem PII — é este texto que será enviado ao endpoint na Fase 3. */
  linhasLimpas: LinhaDoPdf[];
  /** Contagem do que a limpeza removeu, por tipo. */
  piiRemovida: Record<string, number>;
  /** Só para a tela de depuração: o texto cru, antes da limpeza. */
  linhasBrutas: LinhaDoPdf[];
  /** Nome original do arquivo, para identificação na UI. */
  nomeDoArquivo: string;
}

export type MotivoDeFalha =
  | 'nao-reconhecido'
  | 'sem-transacoes'
  | 'arquivo-invalido'
  | 'inesperado';

export class FalhaNaAnalise extends Error {
  readonly motivo: MotivoDeFalha;

  constructor(motivo: MotivoDeFalha) {
    super(motivo);
    this.name = 'FalhaNaAnalise';
    this.motivo = motivo;
  }
}

/**
 * Analisa um único arquivo (PDF ou CSV).
 * Lança FalhaNaAnalise se não conseguir extrair transações.
 */
export async function analisarFatura(arquivo: File): Promise<AnaliseDaFatura> {
  const ehCsv =
    arquivo.type === 'text/csv' ||
    arquivo.name.toLowerCase().endsWith('.csv');

  if (ehCsv) {
    return analisarCsv(arquivo);
  }

  return analisarPdf(arquivo);
}

async function analisarPdf(arquivo: File): Promise<AnaliseDaFatura> {
  const { extrairLinhasDoPdf, ErroDeLeituraDoPdf } = await import('./pdf');

  let linhasBrutas: LinhaDoPdf[];
  try {
    linhasBrutas = await extrairLinhasDoPdf(arquivo);
  } catch (erro) {
    if (erro instanceof ErroDeLeituraDoPdf) {
      throw new FalhaNaAnalise(
        erro.motivo === 'sem-texto' ? 'nao-reconhecido' : 'arquivo-invalido'
      );
    }
    throw new FalhaNaAnalise('inesperado');
  }

  const limpeza = removerPiiDasLinhas(linhasBrutas.map((l) => l.texto));
  const linhasLimpas = linhasBrutas.map((l, i) => ({
    pagina: l.pagina,
    texto: limpeza.linhas[i],
  }));

  const extracao = extrairDoPdf(linhasLimpas);

  if (!extracao) {
    throw new FalhaNaAnalise('nao-reconhecido');
  }

  if (extracao.transacoes.length === 0) {
    throw new FalhaNaAnalise(
      extracao.pareceFatura ? 'sem-transacoes' : 'nao-reconhecido'
    );
  }

  return {
    extracao,
    linhasLimpas,
    piiRemovida: limpeza.removidos,
    linhasBrutas,
    nomeDoArquivo: arquivo.name,
  };
}

async function analisarCsv(arquivo: File): Promise<AnaliseDaFatura> {
  let conteudo: string;
  try {
    conteudo = await arquivo.text();
  } catch {
    throw new FalhaNaAnalise('arquivo-invalido');
  }

  const extracao = extrairDoCsv(conteudo);

  if (!extracao) {
    throw new FalhaNaAnalise('nao-reconhecido');
  }

  if (extracao.transacoes.length === 0) {
    throw new FalhaNaAnalise('sem-transacoes');
  }

  // CSVs não têm linhas de PDF — usamos arrays vazios para manter a interface.
  return {
    extracao,
    linhasLimpas: [],
    piiRemovida: {},
    linhasBrutas: [],
    nomeDoArquivo: arquivo.name,
  };
}
