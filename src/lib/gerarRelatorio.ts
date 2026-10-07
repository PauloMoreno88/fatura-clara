import { analisarFatura, FalhaNaAnalise } from './analisarFatura';
import { categorizarDescricoes, FalhaNaApi } from './api';
import { categoriaConhecida } from './merchants';
import { descricoesUnicas, montarRelatorio, mesclarRelatorios } from './relatorio';
import type { AnaliseDaFatura } from './analisarFatura';
import type { ObterToken } from './api';
import type { Categoria, Relatorio } from '../types';

/**
 * Pipeline completo do upload ao relatório — agora com suporte a múltiplos
 * arquivos e múltiplos bancos.
 */

export interface ResultadoGeracao {
  relatorio: Relatorio;
  /** Análises bem-sucedidas (uma por arquivo reconhecido). */
  analises: AnaliseDaFatura[];
  /** Nomes dos arquivos que não foram reconhecidos por nenhum parser. */
  arquivosNaoReconhecidos: string[];
  /**
   * Gastos que ficaram em "Outros" porque a IA falhou ao categorizá-los (toda ou parte da
   * categorização). O relatório abre assim mesmo; a tela avisa e marca esses gastos.
   */
  idsSemCategoria: string[];
}

export type MotivoFalhaGeracao =
  | 'nao-reconhecido'
  | 'sem-transacoes'
  | 'arquivo-invalido'
  | 'limite-atingido'
  | 'verificacao'
  | 'servico-indisponivel'
  | 'inesperado';

export interface OpcoesGeracao {
  aoAvancarEtapa?: (etapa: number) => void;
  obterToken?: ObterToken;
}

export class FalhaNaGeracao extends Error {
  readonly motivo: MotivoFalhaGeracao;

  constructor(motivo: MotivoFalhaGeracao) {
    super(motivo);
    this.name = 'FalhaNaGeracao';
    this.motivo = motivo;
  }
}

export async function gerarRelatorio(
  arquivos: File[],
  opcoes: OpcoesGeracao = {}
): Promise<ResultadoGeracao> {
  const { aoAvancarEtapa, obterToken } = opcoes;

  aoAvancarEtapa?.(0);

  // Deduplica por nome+tamanho para evitar processar o mesmo arquivo duas vezes.
  const vistos = new Set<string>();
  const arquivosUnicos = arquivos.filter((f) => {
    const chave = `${f.name}::${f.size}`;
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });

  // Etapa 0: analisa cada arquivo — separa reconhecidos dos que falharam.
  const analises: AnaliseDaFatura[] = [];
  const arquivosNaoReconhecidos: string[] = [];

  for (const arquivo of arquivosUnicos) {
    try {
      const analise = await analisarFatura(arquivo);
      analises.push(analise);
    } catch (erro) {
      if (erro instanceof FalhaNaAnalise) {
        if (
          erro.motivo === 'arquivo-invalido' ||
          erro.motivo === 'nao-reconhecido' ||
          erro.motivo === 'sem-transacoes'
        ) {
          arquivosNaoReconhecidos.push(arquivo.name);
        } else {
          throw new FalhaNaGeracao('inesperado');
        }
      } else {
        throw new FalhaNaGeracao('inesperado');
      }
    }
  }

  // Se nenhum arquivo foi reconhecido, falha com o motivo do primeiro.
  if (analises.length === 0) {
    throw new FalhaNaGeracao('nao-reconhecido');
  }

  // Etapa 1: categoriza todas as descrições únicas de todos os arquivos.
  aoAvancarEtapa?.(1);

  const todasDescricoes = new Set<string>();
  for (const analise of analises) {
    for (const d of descricoesUnicas(analise.extracao)) {
      todasDescricoes.add(d);
    }
  }

  const categoriaPorDescricao = new Map<string, Categoria>();
  const desconhecidas: string[] = [];

  for (const descricao of todasDescricoes) {
    const conhecida = categoriaConhecida(descricao);
    if (conhecida) {
      categoriaPorDescricao.set(descricao, conhecida);
    } else {
      desconhecidas.push(descricao);
    }
  }

  // Descrições que a IA não conseguiu categorizar (ficam em "Outros").
  const descricoesSemCategoria = new Set<string>();
  if (desconhecidas.length > 0) {
    let categorias: Categoria[];
    try {
      const resultado = await categorizarDescricoes(desconhecidas, obterToken);
      categorias = resultado.categorias;
      for (const i of resultado.semCategoria) descricoesSemCategoria.add(desconhecidas[i]);
    } catch (erro) {
      if (erro instanceof FalhaNaApi) {
        if (erro.motivo === 'limite-atingido') throw new FalhaNaGeracao('limite-atingido');
        if (erro.motivo === 'verificacao') throw new FalhaNaGeracao('verificacao');
      }
      if (!(erro instanceof FalhaNaApi)) throw new FalhaNaGeracao('inesperado');
      // Serviço fora do ar ou sem rede: a fatura já foi lida, então o relatório sai assim
      // mesmo, com essas descrições em "Outros" (ver `semCategoria`).
      categorias = desconhecidas.map(() => 'Outros');
      for (const d of desconhecidas) descricoesSemCategoria.add(d);
    }
    desconhecidas.forEach((descricao, i) => {
      categoriaPorDescricao.set(descricao, categorias[i] ?? 'Outros');
    });
  }

  // Etapa 2: monta e mescla os relatórios.
  aoAvancarEtapa?.(2);

  const relatorios = analises.map((a) => montarRelatorio(a.extracao, categoriaPorDescricao));
  const relatorio = relatorios.length === 1 ? relatorios[0] : mesclarRelatorios(relatorios);

  const idsSemCategoria = relatorio.transacoes
    .filter((t) => descricoesSemCategoria.has(t.descricao))
    .map((t) => t.id);

  return { relatorio, analises, arquivosNaoReconhecidos, idsSemCategoria };
}
