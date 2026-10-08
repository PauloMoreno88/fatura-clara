import { z } from 'zod';

import { categoriaSchema } from './schema';
import type { MesAgregado } from './comparacao';
import type { MesAnual } from './visaoAnual';
import type { Relatorio } from '../types';

/**
 * Cliente do histórico de faturas (só para quem está logado).
 *
 * Diferente do `/api/categorizar` — que só recebe descrições —, aqui as
 * transações completas viajam, mas apenas quando a pessoa clica em "Salvar".
 * O arquivo original (PDF/CSV) nunca é enviado.
 */

export type MotivoFalhaHistorico =
  | 'nao-autenticado'
  | 'invalido'
  | 'limite'
  | 'mes-ocupado'
  | 'indisponivel'
  | 'rede';

export class FalhaNoHistorico extends Error {
  readonly motivo: MotivoFalhaHistorico;

  constructor(motivo: MotivoFalhaHistorico) {
    super(motivo);
    this.name = 'FalhaNoHistorico';
    this.motivo = motivo;
  }
}

export interface ResumoFatura {
  competencia: string;
  /** Soma dos gastos salvos (sem as despesas fixas, que são somadas na exibição). */
  total: number;
  /** Soma dos ganhos informados no mês. */
  ganhos: number;
  quantidade: number;
  atualizadoEm: string;
  /** Itens a pagar no mês (fatura de cada banco e despesas fixas) e quantos já estão pagos. */
  pagamentos: { total: number; pagos: number };
}

const resumosSchema = z.object({
  faturas: z.array(
    z.object({
      competencia: z.string(),
      total: z.number(),
      // Resposta antiga (antes do resumo do mês) não traz os ganhos.
      ganhos: z.number().default(0),
      quantidade: z.number(),
      atualizadoEm: z.string(),
      pagamentos: z.object({ total: z.number(), pagos: z.number() }),
    })
  ),
});

const relatorioSalvoSchema = z.object({
  competencia: z.string(),
  totalGasto: z.number(),
  transacoes: z.array(
    z.object({
      id: z.string(),
      descricao: z.string(),
      valor: z.number(),
      data: z.string().optional(),
      categoria: categoriaSchema,
      origem: z.enum(['fatura', 'manual', 'estorno']),
      banco: z.string().optional(),
      cobrarDe: z.string().optional(),
      parcelamento: z.object({ parcelaAtual: z.number(), parcelaTotal: z.number() }).optional(),
      pago: z.boolean().optional(),
    })
  ),
  ganhos: z.array(z.object({ descricao: z.string(), valor: z.number() })),
  bancosPagos: z.array(z.string()).default([]),
  cobrancasRecebidas: z.array(z.string()).default([]),
});

/** Chamada à API autenticada (cookie de sessão). Traduz falhas em `FalhaNoHistorico`. */
export async function chamarApi(url: string, init?: RequestInit): Promise<unknown> {
  let resposta: Response;
  try {
    resposta = await fetch(url, {
      credentials: 'same-origin',
      signal: AbortSignal.timeout(20_000),
      ...init,
    });
  } catch {
    throw new FalhaNoHistorico('rede');
  }

  if (resposta.status === 401) throw new FalhaNoHistorico('nao-autenticado');
  if (resposta.status === 400) throw new FalhaNoHistorico('invalido');
  if (resposta.status === 409) throw new FalhaNoHistorico('limite');
  if (!resposta.ok) throw new FalhaNoHistorico('indisponivel');

  try {
    return await resposta.json();
  } catch {
    throw new FalhaNoHistorico('indisponivel');
  }
}

export async function listarFaturas(): Promise<ResumoFatura[]> {
  const validado = resumosSchema.safeParse(await chamarApi('/api/faturas'));
  if (!validado.success) throw new FalhaNoHistorico('indisponivel');
  return validado.data.faturas;
}

export async function carregarFatura(competencia: string): Promise<Relatorio> {
  const validado = relatorioSalvoSchema.safeParse(await chamarApi(`/api/faturas/${competencia}`));
  if (!validado.success) throw new FalhaNoHistorico('indisponivel');
  return validado.data;
}

/** O que o "Salvar no histórico" envia de um relatório (sem o mês). */
export function conteudoParaSalvar(relatorio: Relatorio) {
  return {
    // Despesas fixas só existem na tela; a comparação soma as regras à parte.
    transacoes: relatorio.transacoes
      .filter((t) => t.origem !== 'fixa')
      .map(({ descricao, valor, data, categoria, origem, banco, cobrarDe, parcelamento, pago }) => ({
        descricao,
        valor,
        data,
        categoria,
        origem,
        banco,
        cobrarDe,
        parcelamento,
        pago,
      })),
    ganhos: relatorio.ganhos,
    bancosPagos: relatorio.bancosPagos ?? [],
    cobrancasRecebidas: relatorio.cobrancasRecebidas ?? [],
  };
}

/**
 * Os dois relatórios salvariam a mesma coisa? Serve para saber se há alterações
 * que ainda não foram para o histórico (o que só existe na tela, como os gastos
 * ocultos da simulação, não conta).
 */
export function mesmoConteudo(a: Relatorio, b: Relatorio): boolean {
  return JSON.stringify(conteudoParaSalvar(a)) === JSON.stringify(conteudoParaSalvar(b));
}

/** Salva (ou substitui) o relatório do mês. */
export async function salvarFatura(relatorio: Relatorio, competencia: string): Promise<void> {
  await chamarApi('/api/faturas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ competencia, ...conteudoParaSalvar(relatorio) }),
  });
}

/**
 * Muda o mês de um registro salvo. Se o mês novo já tem registro, falha com 'mes-ocupado',
 * a menos que `substituir` seja verdadeiro (aí o registro antigo daquele mês é apagado).
 */
export async function moverFatura(
  competencia: string,
  novoMes: string,
  substituir: boolean
): Promise<void> {
  try {
    await chamarApi(`/api/faturas/${competencia}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ novoMes, substituir }),
    });
  } catch (erro) {
    // Nesta rota, o 409 é sempre "já existe registro no mês novo".
    if (erro instanceof FalhaNoHistorico && erro.motivo === 'limite') {
      throw new FalhaNoHistorico('mes-ocupado');
    }
    throw erro;
  }
}

export async function apagarFatura(competencia: string): Promise<void> {
  await chamarApi(`/api/faturas/${competencia}`, { method: 'DELETE' });
}

const comparacaoSchema = z.object({
  meses: z.array(
    z.object({
      competencia: z.string(),
      total: z.number(),
      porCategoria: z.partialRecord(categoriaSchema, z.number()),
    })
  ),
});

/** Totais por mês e por categoria de tudo que foi salvo, do mais antigo ao mais recente. */
export async function carregarComparacao(): Promise<MesAgregado[]> {
  let resposta: Response;
  try {
    resposta = await fetch('/api/comparacao', {
      credentials: 'same-origin',
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new FalhaNoHistorico('rede');
  }
  if (resposta.status === 401) throw new FalhaNoHistorico('nao-autenticado');
  if (!resposta.ok) throw new FalhaNoHistorico('indisponivel');

  let json: unknown;
  try {
    json = await resposta.json();
  } catch {
    throw new FalhaNoHistorico('indisponivel');
  }
  const validado = comparacaoSchema.safeParse(json);
  if (!validado.success) throw new FalhaNoHistorico('indisponivel');
  return validado.data.meses;
}

const visaoAnualSchema = z.object({
  meses: z.array(
    z.object({
      competencia: z.string(),
      total: z.number(),
      porBanco: z.record(z.string(), z.number()),
      porPessoa: z.record(z.string(), z.number()),
    })
  ),
});

/** Totais por mês × banco e mês × pessoa dos últimos 12 meses salvos, do mais antigo ao mais recente. */
export async function carregarVisaoAnual(): Promise<MesAnual[]> {
  let resposta: Response;
  try {
    resposta = await fetch('/api/comparacao-anual', {
      credentials: 'same-origin',
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new FalhaNoHistorico('rede');
  }
  if (resposta.status === 401) throw new FalhaNoHistorico('nao-autenticado');
  if (!resposta.ok) throw new FalhaNoHistorico('indisponivel');

  let json: unknown;
  try {
    json = await resposta.json();
  } catch {
    throw new FalhaNoHistorico('indisponivel');
  }
  const validado = visaoAnualSchema.safeParse(json);
  if (!validado.success) throw new FalhaNoHistorico('indisponivel');
  return validado.data.meses;
}
