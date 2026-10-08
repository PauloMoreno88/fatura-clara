import { deCentavos } from './_faturas';

/**
 * Visão anual: agrega as linhas (mês, banco, pessoa, soma em centavos) do banco por mês,
 * banco e pessoa. Lógica pura: o SQL fica na rota, o formato aqui — para testar sem D1.
 */

export interface LinhaVisaoAnual {
  mesRef: string;
  banco: string | null;
  origem: string;
  cobrarDe: string | null;
  centavos: number;
}

export interface MesVisaoAnualApi {
  competencia: string;
  total: number;
  porBanco: Record<string, number>;
  porPessoa: Record<string, number>;
}

/** Quantos meses mais recentes a visão anual devolve. */
export const MESES_DA_VISAO_ANUAL = 12;

/** Mesmos nomes de `lib/cores.ts` (`BANCO_AVULSO`, `BANCO_NAO_INFORMADO`) e do gasto sem `cobrarDe`. */
export const GRUPO_AVULSO = 'Manuais e fixas';
export const GRUPO_NAO_INFORMADO = 'Banco não informado';
export const PESSOA_PROPRIA = 'Você';

export function grupoDoBancoSalvo(banco: string | null, origem: string): string {
  return banco?.trim() || (origem === 'manual' ? GRUPO_AVULSO : GRUPO_NAO_INFORMADO);
}

export function pessoaDoGasto(cobrarDe: string | null): string {
  return cobrarDe?.trim() || PESSOA_PROPRIA;
}

export function agruparVisaoAnual(linhas: LinhaVisaoAnual[]): MesVisaoAnualApi[] {
  const porMes = new Map<
    string,
    { total: number; porBanco: Map<string, number>; porPessoa: Map<string, number> }
  >();
  const somar = (mapa: Map<string, number>, chave: string, centavos: number) =>
    mapa.set(chave, (mapa.get(chave) ?? 0) + centavos);

  for (const linha of linhas) {
    const mes = porMes.get(linha.mesRef) ?? { total: 0, porBanco: new Map(), porPessoa: new Map() };
    mes.total += linha.centavos;
    somar(mes.porBanco, grupoDoBancoSalvo(linha.banco, linha.origem), linha.centavos);
    somar(mes.porPessoa, pessoaDoGasto(linha.cobrarDe), linha.centavos);
    porMes.set(linha.mesRef, mes);
  }

  const emReais = (mapa: Map<string, number>) =>
    Object.fromEntries([...mapa.entries()].map(([chave, centavos]) => [chave, deCentavos(centavos)]));

  return [...porMes.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-MESES_DA_VISAO_ANUAL)
    .map(([competencia, mes]) => ({
      competencia,
      total: deCentavos(mes.total),
      porBanco: emReais(mes.porBanco),
      porPessoa: emReais(mes.porPessoa),
    }));
}
