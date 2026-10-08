/** As partes do relatório, cada uma numa aba (`AbasDoRelatorio`). */
export type AbaDoRelatorio = 'resumo' | 'gastos' | 'pagamentos';

export interface ItemDaAba {
  aba: AbaDoRelatorio;
  rotulo: string;
  /** Uma linha curta com o que tem dentro da aba ("84 lançamentos", "R$ 2.880,30 a pagar"). */
  resumo: string;
  /** Ponto de aviso ao lado do nome (ex.: gastos sem categoria). */
  aviso?: string;
}

export const idDaAba = (aba: AbaDoRelatorio) => `aba-relatorio-${aba}`;
export const idDoPainel = (aba: AbaDoRelatorio) => `painel-relatorio-${aba}`;
