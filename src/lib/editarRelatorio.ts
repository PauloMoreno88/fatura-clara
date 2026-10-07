import type { Categoria, Ganho, Relatorio, Transacao } from '../types';

/**
 * Edições do relatório, TODAS em memória (seção 5, passo 6).
 *
 * São funções puras: recebem um relatório e devolvem um novo, sem mutar o
 * original — o React troca a referência e re-renderiza. Nada é persistido nem
 * reenviado ao servidor; as correções da pessoa valem só para esta sessão.
 */

/** Recalcula o total a partir das transações (fonte única da verdade). */
function comTotalAtualizado(relatorio: Relatorio, transacoes: Transacao[]): Relatorio {
  return {
    ...relatorio,
    transacoes,
    totalGasto: transacoes.reduce((soma, t) => soma + t.valor, 0),
  };
}

/** Troca a categoria de uma transação (recategorização inline). */
export function recategorizar(
  relatorio: Relatorio,
  id: string,
  categoria: Categoria
): Relatorio {
  const transacoes = relatorio.transacoes.map((t) =>
    t.id === id ? { ...t, categoria } : t
  );
  // O total não muda, mas manter o caminho único simplifica o código.
  return comTotalAtualizado(relatorio, transacoes);
}

export interface NovoGastoManual {
  descricao: string;
  valor: number;
  categoria: Categoria;
}

/** Adiciona um gasto informado manualmente pela pessoa. */
export function adicionarGasto(relatorio: Relatorio, novo: NovoGastoManual): Relatorio {
  const transacao: Transacao = {
    id: crypto.randomUUID(),
    descricao: novo.descricao.trim(),
    valor: novo.valor,
    categoria: novo.categoria,
    origem: 'manual',
  };
  return comTotalAtualizado(relatorio, [...relatorio.transacoes, transacao]);
}

/** Remove uma transação (útil para desfazer um gasto manual). */
export function removerTransacao(relatorio: Relatorio, id: string): Relatorio {
  return comTotalAtualizado(
    relatorio,
    relatorio.transacoes.filter((t) => t.id !== id)
  );
}

/** Bancos de fatura presentes no relatório (gastos manuais e fixas não têm banco). */
export function bancosDoRelatorio(relatorio: Relatorio): string[] {
  return [...new Set(relatorio.transacoes.flatMap((t) => (t.banco ? [t.banco] : [])))];
}

export type ResultadoInclusao =
  | { ok: true; relatorio: Relatorio; adicionados: string[]; substituidos: string[] }
  | { ok: false; motivo: 'banco-diferente'; bancosDoArquivo: string[] };

/**
 * Junta faturas novas a um relatório já aberto, sem perder o que a pessoa já fez nele.
 *
 * Se o arquivo novo é de um banco que já está no relatório, os gastos antigos desse banco
 * saem (senão contariam em dobro). Com `trocar`, o arquivo tem de ser daquele banco; se não
 * for, nada muda e o resultado diz de qual banco ele é.
 */
export function incluirFaturas(
  atual: Relatorio,
  novo: Relatorio,
  { trocar }: { trocar?: string } = {}
): ResultadoInclusao {
  const bancosDoArquivo = bancosDoRelatorio(novo);
  if (trocar && !bancosDoArquivo.includes(trocar)) {
    return { ok: false, motivo: 'banco-diferente', bancosDoArquivo };
  }

  const existentes = bancosDoRelatorio(atual);
  const substituidos = bancosDoArquivo.filter((b) => existentes.includes(b));
  const adicionados = bancosDoArquivo.filter((b) => !existentes.includes(b));
  const mantidas = atual.transacoes.filter((t) => !t.banco || !substituidos.includes(t.banco));

  return {
    ok: true,
    relatorio: {
      ...comTotalAtualizado(atual, [...mantidas, ...novo.transacoes]),
      competencia: atual.competencia ?? novo.competencia,
    },
    adicionados,
    substituidos,
  };
}

/** Tira do relatório todos os gastos de um banco (e a marcação de fatura paga dele). */
export function excluirBanco(relatorio: Relatorio, banco: string): Relatorio {
  return {
    ...comTotalAtualizado(
      relatorio,
      relatorio.transacoes.filter((t) => t.banco !== banco)
    ),
    bancosPagos: (relatorio.bancosPagos ?? []).filter((b) => b !== banco),
  };
}

/** Devolve um gasto apagado ao lugar onde estava (o "Desfazer" depois de apagar). */
export function restaurarTransacao(
  relatorio: Relatorio,
  transacao: Transacao,
  indice: number
): Relatorio {
  if (relatorio.transacoes.some((t) => t.id === transacao.id)) return relatorio;
  const transacoes = [...relatorio.transacoes];
  transacoes.splice(Math.min(Math.max(indice, 0), transacoes.length), 0, transacao);
  return comTotalAtualizado(relatorio, transacoes);
}

/**
 * Define (ou limpa) a renda do mês. Guardamos como um único ganho "Renda";
 * `null` ou zero limpa, e o saldo/percentual comprometido voltam a sumir.
 */
export function definirRenda(relatorio: Relatorio, valor: number | null): Relatorio {
  const ganhos = valor && valor > 0 ? [{ descricao: 'Renda do mês', valor }] : [];
  return { ...relatorio, ganhos };
}

/** Adiciona um ganho (salário, extra, freela...) à lista do mês. */
export function adicionarGanho(relatorio: Relatorio, ganho: Ganho): Relatorio {
  return {
    ...relatorio,
    ganhos: [
      ...relatorio.ganhos,
      { descricao: ganho.descricao.trim(), valor: ganho.valor },
    ],
  };
}

/** Remove o ganho na posição `indice`. */
export function removerGanho(relatorio: Relatorio, indice: number): Relatorio {
  return { ...relatorio, ganhos: relatorio.ganhos.filter((_, i) => i !== indice) };
}

/**
 * Marca (ou desmarca) um gasto como "usado por outra pessoa". Nome vazio limpa a marca.
 * O total não muda: o gasto continua na fatura, só passa a aparecer também na lista de cobranças.
 */
export function definirCobrarDe(
  relatorio: Relatorio,
  id: string,
  pessoa: string | null
): Relatorio {
  const digitado = pessoa?.trim() ?? '';
  // Mesmo nome com outra caixa ("maria" / "Maria") reaproveita a grafia já usada.
  const nome =
    relatorio.transacoes.find(
      (t) => t.cobrarDe && t.cobrarDe.toLowerCase() === digitado.toLowerCase()
    )?.cobrarDe ?? digitado;
  const transacoes = relatorio.transacoes.map((t) => {
    if (t.id !== id) return t;
    const { cobrarDe: _antigo, ...resto } = t;
    return nome ? { ...resto, cobrarDe: nome } : resto;
  });
  return comTotalAtualizado(relatorio, transacoes);
}

/** Marca (ou desmarca) um banco da fatura como pago. */
export function alternarBancoPago(relatorio: Relatorio, banco: string): Relatorio {
  const atuais = relatorio.bancosPagos ?? [];
  return {
    ...relatorio,
    bancosPagos: atuais.includes(banco)
      ? atuais.filter((b) => b !== banco)
      : [...atuais, banco],
  };
}

/** Marca (ou desmarca) um gasto manual como pago. Não mexe no total. */
export function alternarGastoPago(relatorio: Relatorio, id: string): Relatorio {
  return {
    ...relatorio,
    transacoes: relatorio.transacoes.map((t) => {
      if (t.id !== id || t.origem !== 'manual') return t;
      const { pago: _antigo, ...resto } = t;
      return t.pago ? resto : { ...resto, pago: true };
    }),
  };
}

/** Marca (ou desmarca) que a pessoa já pagou o que devia. Nomes comparam sem diferenciar maiúsculas. */
export function alternarCobrancaRecebida(
  relatorio: Relatorio,
  pessoa: string
): Relatorio {
  const atuais = relatorio.cobrancasRecebidas ?? [];
  const igual = (a: string) => a.toLowerCase() === pessoa.toLowerCase();
  return {
    ...relatorio,
    cobrancasRecebidas: atuais.some(igual)
      ? atuais.filter((a) => !igual(a))
      : [...atuais, pessoa],
  };
}
