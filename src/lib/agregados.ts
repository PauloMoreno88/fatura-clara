import { BANCO_AVULSO, BANCO_NAO_INFORMADO } from './cores';
import { PREFIXO_ID_FIXA } from './despesasFixas';
import type { Categoria, Relatorio, Transacao } from '../types';

/**
 * Cálculos derivados do relatório para a tela (seção 9.3).
 *
 * São funções puras: recebem o relatório (e, opcionalmente, os ganhos
 * informados) e devolvem números prontos para renderizar. Nada é mutado.
 */

export interface CategoriaAgregada {
  categoria: Categoria;
  total: number;
  /** Fração do total gasto, de 0 a 1. */
  fracao: number;
  quantidade: number;
  transacoes: Transacao[];
}

export interface BancoAgregado {
  /** Nome do banco, ou `BANCO_AVULSO` para gastos manuais e despesas fixas. */
  banco: string;
  total: number;
  /** Fração do total gasto, de 0 a 1. */
  fracao: number;
  quantidade: number;
}

export interface Agregados {
  totalGasto: number;
  quantidade: number;
  competencia?: string;

  /** Categorias com gasto, ordenadas do maior para o menor. */
  porCategoria: CategoriaAgregada[];
  /** A categoria de maior gasto — o destaque da tela. */
  maiorCategoria?: CategoriaAgregada;
  /** Gasto por banco, do maior para o menor. */
  porBanco: BancoAgregado[];

  /** Transações parceladas, ordenadas por valor. */
  parcelas: Transacao[];
  /** Soma das parcelas desta fatura. */
  totalParcelas: number;

  /** Preenchidos só quando a pessoa informa os ganhos. */
  totalGanhos: number;
  saldo?: number;
  /** Fração da renda comprometida com a fatura, de 0 a 1. */
  fracaoComprometida?: number;
}

export function calcularAgregados(relatorio: Relatorio): Agregados {
  const { transacoes, totalGasto, competencia } = relatorio;

  const porCategoria = agruparPorCategoria(transacoes, totalGasto);
  const parcelas = transacoes
    .filter((t) => t.parcelamento)
    .sort((a, b) => b.valor - a.valor);

  const totalGanhos = relatorio.ganhos.reduce((soma, g) => soma + g.valor, 0);

  return {
    totalGasto,
    quantidade: transacoes.length,
    competencia,
    porCategoria,
    maiorCategoria: porCategoria[0],
    porBanco: agruparPorBanco(transacoes, totalGasto),
    parcelas,
    totalParcelas: parcelas.reduce((soma, t) => soma + t.valor, 0),
    totalGanhos,
    saldo: totalGanhos > 0 ? totalGanhos - totalGasto : undefined,
    fracaoComprometida: totalGanhos > 0 ? totalGasto / totalGanhos : undefined,
  };
}

/** Em qual item do "Gastos por banco" o gasto entra: o banco, ou o grupo dos avulsos. */
export function grupoDoBanco(t: Transacao): string {
  return (
    t.banco ??
    (t.origem === 'manual' || t.origem === 'fixa' ? BANCO_AVULSO : BANCO_NAO_INFORMADO)
  );
}

/**
 * Só os gastos de um item do "Gastos por banco" (um banco, ou "Manuais e fixas"), com o total
 * refeito. Sem filtro, devolve o mesmo relatório.
 */
export function filtrarPorBanco(relatorio: Relatorio, grupo: string | null): Relatorio {
  if (grupo === null) return relatorio;
  const transacoes = relatorio.transacoes.filter((t) => grupoDoBanco(t) === grupo);
  return {
    ...relatorio,
    transacoes,
    totalGasto: transacoes.reduce((soma, t) => soma + t.valor, 0),
  };
}

export function agruparPorBanco(
  transacoes: Transacao[],
  totalGasto: number
): BancoAgregado[] {
  const mapa = new Map<string, { total: number; quantidade: number }>();
  for (const t of transacoes) {
    const chave = grupoDoBanco(t);
    const atual = mapa.get(chave) ?? { total: 0, quantidade: 0 };
    atual.total += t.valor;
    atual.quantidade += 1;
    mapa.set(chave, atual);
  }
  return [...mapa]
    .filter(([, v]) => v.total > 0)
    .map(([banco, v]) => ({
      banco,
      total: v.total,
      quantidade: v.quantidade,
      fracao: totalGasto > 0 ? v.total / totalGasto : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

function agruparPorCategoria(
  transacoes: Transacao[],
  totalGasto: number
): CategoriaAgregada[] {
  const mapa = new Map<Categoria, Transacao[]>();

  for (const t of transacoes) {
    const lista = mapa.get(t.categoria);
    if (lista) {
      lista.push(t);
    } else {
      mapa.set(t.categoria, [t]);
    }
  }

  const agregadas: CategoriaAgregada[] = [];
  for (const [categoria, lista] of mapa) {
    const total = lista.reduce((soma, t) => soma + t.valor, 0);
    agregadas.push({
      categoria,
      total,
      fracao: totalGasto > 0 ? total / totalGasto : 0,
      quantidade: lista.length,
      // Dentro da categoria, maior gasto primeiro (a tela ordena assim por padrão).
      transacoes: [...lista].sort((a, b) => b.valor - a.valor),
    });
  }

  return agregadas.sort((a, b) => b.total - a.total);
}

/** Ordenações disponíveis na listagem por categoria (seção 9.3). */
export type OrdemTransacao = 'valor' | 'data';

/** Ordena uma lista de transações sem mutar a original. */
export function ordenarTransacoes(
  transacoes: Transacao[],
  ordem: OrdemTransacao
): Transacao[] {
  const copia = [...transacoes];

  if (ordem === 'valor') {
    return copia.sort((a, b) => b.valor - a.valor);
  }

  // Por data: mais recente primeiro; transações sem data vão para o fim.
  return copia.sort((a, b) => {
    if (!a.data && !b.data) return 0;
    if (!a.data) return 1;
    if (!b.data) return -1;
    return b.data.localeCompare(a.data);
  });
}

/** Só gasto de verdade pode ser cobrado de alguém: estorno, valor negativo e despesa fixa não. */
export function podeCobrar(transacao: Transacao): boolean {
  return (
    transacao.origem !== 'estorno' && transacao.origem !== 'fixa' && transacao.valor > 0
  );
}

export interface CobrancaDaPessoa {
  pessoa: string;
  total: number;
  transacoes: Transacao[];
}

/** Gastos marcados como "de outra pessoa", agrupados por quem deve, do maior para o menor valor. */
export function cobrancasPorPessoa(transacoes: Transacao[]): CobrancaDaPessoa[] {
  const mapa = new Map<string, Transacao[]>();
  for (const t of transacoes) {
    const nome = t.cobrarDe;
    if (!nome) continue;
    // Mesmo nome com outra caixa é a mesma pessoa; vale a grafia da primeira marcação.
    const chave =
      [...mapa.keys()].find((k) => k.toLowerCase() === nome.toLowerCase()) ?? nome;
    mapa.set(chave, [...(mapa.get(chave) ?? []), t]);
  }
  return [...mapa]
    .map(([pessoa, lista]) => ({
      pessoa,
      total: lista.reduce((soma, t) => soma + t.valor, 0),
      transacoes: [...lista].sort((a, b) => b.valor - a.valor),
    }))
    .sort((a, b) => b.total - a.total);
}

/** Bancos que representam uma fatura de verdade (fora gastos manuais, fixas e "não informado"). */
export function bancosDeFatura(porBanco: BancoAgregado[]): BancoAgregado[] {
  return porBanco.filter(
    (b) => b.banco !== BANCO_AVULSO && b.banco !== BANCO_NAO_INFORMADO
  );
}

/**
 * O que falta pagar no mês, com as mesmas linhas de "Pagamentos do mês": a fatura de cada banco,
 * os gastos adicionados à mão e as despesas fixas (as pagas vêm pelo id da regra, sem o prefixo).
 */
export function faltaPagar({
  bancos,
  bancosPagos,
  manuais,
  fixas,
  fixasPagas,
}: {
  bancos: BancoAgregado[];
  bancosPagos: readonly string[];
  manuais: Transacao[];
  fixas: Transacao[];
  fixasPagas: ReadonlySet<string>;
}): { itens: number; emAberto: number; valor: number } {
  const linhas = [
    ...bancos.map((b) => ({ valor: b.total, paga: bancosPagos.includes(b.banco) })),
    ...manuais.map((t) => ({ valor: t.valor, paga: t.pago === true })),
    ...fixas.map((t) => ({
      valor: t.valor,
      paga: fixasPagas.has(t.id.slice(PREFIXO_ID_FIXA.length)),
    })),
  ];
  const abertas = linhas.filter((l) => !l.paga);
  return {
    itens: linhas.length,
    emAberto: abertas.length,
    valor: abertas.reduce((soma, l) => soma + l.valor, 0),
  };
}
