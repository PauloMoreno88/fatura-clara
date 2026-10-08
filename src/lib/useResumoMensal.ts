import { useCallback, useState } from 'react';

import { FalhaNoHistorico, gerarResumoDoMes } from './historico';

export interface EstadoDoResumo {
  /** Mês salvo a que o resumo pertence; sem ele (relatório ainda não salvo) não há o que gerar. */
  mes?: string;
  texto?: string;
  geradoEm?: string;
  gerando: boolean;
  erro: string;
  /** Já havia um resumo quando a pessoa salvou de novo: pergunta se quer gerar outro. */
  perguntando: boolean;
}

export function mensagemDeFalhaDoResumo(erro: unknown): string {
  const motivo = erro instanceof FalhaNoHistorico ? erro.motivo : 'indisponivel';
  if (motivo === 'limite-diario') return 'Você chegou ao limite de resumos de hoje. Tente amanhã.';
  if (motivo === 'rede') return 'Sem conexão. Tente de novo.';
  if (motivo === 'nao-autenticado') return 'Sua sessão expirou. Entre novamente.';
  return 'Não foi possível gerar o resumo agora. O mês continua salvo; tente de novo.';
}

/**
 * Resumo em texto do mês aberto no relatório. Gerar nunca bloqueia nem desfaz o "Salvar no
 * histórico": se a IA falhar, o mês continua salvo e a tela oferece "Gerar resumo".
 */
export function useResumoMensal(inicial: { mes?: string; texto?: string; geradoEm?: string }) {
  const [estado, setEstado] = useState<EstadoDoResumo>({
    ...inicial,
    gerando: false,
    erro: '',
    perguntando: false,
  });

  const gerar = useCallback(async (mes: string) => {
    setEstado((e) => ({ ...e, mes, gerando: true, erro: '', perguntando: false }));
    try {
      const novo = await gerarResumoDoMes(mes);
      setEstado((e) => ({ ...e, ...novo, gerando: false }));
    } catch (erro) {
      setEstado((e) => ({ ...e, gerando: false, erro: mensagemDeFalhaDoResumo(erro) }));
    }
  }, []);

  /**
   * Chamado logo depois de salvar o mês. Sem resumo anterior, gera na hora; com resumo, mantém o
   * antigo e pergunta se a pessoa quer outro.
   */
  const aoSalvar = useCallback(
    (mes: string, anterior: { texto?: string; geradoEm?: string }) => {
      if (anterior.texto) {
        setEstado((e) => ({ ...e, mes, ...anterior, erro: '', perguntando: true }));
        return;
      }
      void gerar(mes);
    },
    [gerar]
  );

  const manter = useCallback(() => setEstado((e) => ({ ...e, perguntando: false })), []);

  return { estado, gerar, aoSalvar, manter };
}

export type ResumoMensal = ReturnType<typeof useResumoMensal>;
