import { carregarComparacao, FalhaNoHistorico } from './historico';
import type { MesAgregado } from './comparacao';

export type EstadoComparacao =
  | { tipo: 'carregando' }
  | { tipo: 'pronto'; meses: MesAgregado[] }
  | { tipo: 'erro'; mensagem: string };

/** Carrega os dados durante a transição e preserva o erro para a tela de destino. */
export async function prepararComparacao(): Promise<EstadoComparacao> {
  try {
    return { tipo: 'pronto', meses: await carregarComparacao() };
  } catch (erro) {
    const motivo = erro instanceof FalhaNoHistorico ? erro.motivo : 'indisponivel';
    return {
      tipo: 'erro',
      mensagem:
        motivo === 'nao-autenticado'
          ? 'Entre com o Google para comparar seus meses.'
          : motivo === 'rede'
            ? 'Sem conexão. Tente de novo.'
            : 'Não foi possível carregar a comparação agora.',
    };
  }
}
