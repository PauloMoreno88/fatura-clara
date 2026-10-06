import { formatarCompetencia } from './formato';
import type { Relatorio } from '../types';

/**
 * Exportação para Excel com SheetJS, no navegador (seção 12).
 *
 * Colunas: descrição, categoria, valor, data, parcela. O arquivo é montado a
 * partir do relatório que já está em memória — nada é enviado ao servidor.
 */

/** Caracteres que fazem o Excel interpretar a célula como fórmula. */
const INICIOS_DE_FORMULA = ['=', '+', '-', '@', '\t', '\r'];

/**
 * Neutraliza injeção de fórmula (seção 11).
 *
 * Uma descrição de fatura como `=SOMA(...)` ou `@cmd` seria executada como
 * fórmula ao abrir a planilha. Prefixar com apóstrofo faz o Excel tratar a
 * célula como texto literal, sem executar nada.
 */
export function sanitizarCelula(valor: string): string {
  if (valor.length > 0 && INICIOS_DE_FORMULA.includes(valor[0])) {
    return `'${valor}`;
  }
  return valor;
}

/** Uma linha da planilha, já com os cabeçalhos em português. */
interface LinhaPlanilha {
  Descrição: string;
  Categoria: string;
  Banco: string;
  Valor: number;
  Data: string;
  Parcela: string;
}

/** Monta as linhas da planilha a partir do relatório (função pura, testável). */
export function montarLinhasDaPlanilha(relatorio: Relatorio): LinhaPlanilha[] {
  return relatorio.transacoes.map((t) => ({
    // Só os campos de texto podem carregar fórmula; valor é número.
    Descrição: sanitizarCelula(t.descricao),
    Categoria: sanitizarCelula(t.categoria),
    Banco: sanitizarCelula(t.banco ?? ''),
    Valor: t.valor,
    Data: t.data ?? '',
    Parcela: t.parcelamento
      ? `${t.parcelamento.parcelaAtual}/${t.parcelamento.parcelaTotal}`
      : '',
  }));
}

/** Nome do arquivo, ex.: "spybank-2026-07.xlsx". */
export function nomeDoArquivoExcel(relatorio: Relatorio): string {
  const sufixo = relatorio.competencia ?? 'relatorio';
  return `spybank-${sufixo}.xlsx`;
}

/**
 * Gera e dispara o download do Excel. Só roda no navegador (usa o DOM via
 * `XLSX.writeFile`).
 *
 * O SheetJS é carregado sob demanda: é pesado e só faz falta quando a pessoa de
 * fato exporta, então não entra no chunk do relatório até o clique.
 */
export async function exportarExcel(relatorio: Relatorio): Promise<void> {
  const XLSX = await import('xlsx');

  const linhas = montarLinhasDaPlanilha(relatorio);
  const planilha = XLSX.utils.json_to_sheet(linhas);

  // Larguras de coluna aproximadas para não sair tudo espremido.
  planilha['!cols'] = [
    { wch: 36 }, // Descrição
    { wch: 16 }, // Categoria
    { wch: 18 }, // Banco
    { wch: 12 }, // Valor
    { wch: 12 }, // Data
    { wch: 10 }, // Parcela
  ];

  const livro = XLSX.utils.book_new();
  const titulo = formatarCompetencia(relatorio.competencia) ?? 'Fatura';
  // Nome da aba: o Excel limita a 31 caracteres e proíbe alguns símbolos.
  XLSX.utils.book_append_sheet(livro, planilha, titulo.slice(0, 31));

  XLSX.writeFile(livro, nomeDoArquivoExcel(relatorio));
}
