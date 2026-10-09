import { z } from 'zod';
import {
  estadoVisaoFuturaSchema,
  iniciarFuturoSchema,
  planejamentoFuturoSchema,
  salvarFuturoSchema,
} from './visaoFutura';
import type {
  ConteudoFuturo,
  EstadoVisaoFutura,
  PlanejamentoFuturo,
} from './visaoFutura';

export class FalhaNaVisaoFutura extends Error {
  readonly motivo: string;
  constructor(motivo: string) {
    super(motivo);
    this.motivo = motivo;
    this.name = 'FalhaNaVisaoFutura';
  }
}
async function chamar(init?: RequestInit): Promise<unknown> {
  let resposta: Response;
  try {
    resposta = await fetch('/api/visao-futura', {
      credentials: 'same-origin',
      signal: AbortSignal.timeout(20_000),
      ...init,
    });
  } catch {
    throw new FalhaNaVisaoFutura('rede');
  }
  let corpo: unknown;
  try {
    corpo = await resposta.json();
  } catch {
    throw new FalhaNaVisaoFutura('indisponivel');
  }
  if (!resposta.ok) {
    const erro = z.object({ erro: z.string() }).safeParse(corpo);
    throw new FalhaNaVisaoFutura(erro.success ? erro.data.erro : 'indisponivel');
  }
  return corpo;
}
export async function carregarVisaoFutura(): Promise<EstadoVisaoFutura> {
  return estadoVisaoFuturaSchema.parse(await chamar());
}
export async function iniciarVisaoFutura(
  estado: EstadoVisaoFutura
): Promise<PlanejamentoFuturo> {
  if (!estado.referencia) throw new FalhaNaVisaoFutura('sem-referencia');
  const corpo = iniciarFuturoSchema.parse({
    referenciaId: estado.referencia.id,
    referenciaAtualizadaEm: estado.referencia.atualizadoEm,
    anteriorId: estado.planejamento?.id ?? null,
    anteriorVersao: estado.planejamento?.versao ?? null,
  });
  return z.object({ planejamento: planejamentoFuturoSchema }).parse(
    await chamar({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    })
  ).planejamento;
}
export async function salvarVisaoFutura(
  id: string,
  versao: number,
  futuro: ConteudoFuturo
): Promise<{ versao: number; atualizadoEm: string }> {
  const corpo = salvarFuturoSchema.parse({ id, versao, futuro });
  return z.object({ versao: z.number().int(), atualizadoEm: z.string() }).parse(
    await chamar({
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    })
  );
}
export function mensagemVisaoFutura(erro: unknown): string {
  const motivo = erro instanceof FalhaNaVisaoFutura ? erro.motivo : 'indisponivel';
  if (motivo === 'rede')
    return 'Sem conexão. Suas alterações continuam nesta tela. Tente salvar novamente.';
  if (motivo === 'nao-autenticado')
    return 'Sua sessão expirou. Entre novamente para continuar.';
  if (motivo === 'conflito')
    return 'O planejamento mudou em outra aba. Reabra a Visão futura para carregar a versão salva.';
  if (motivo === 'referencia-mudou' || motivo === 'sem-referencia')
    return 'O último mês salvo mudou. Reabra a Visão futura para revisar a referência.';
  return 'Não foi possível concluir esta ação na Visão futura. Tente novamente.';
}
