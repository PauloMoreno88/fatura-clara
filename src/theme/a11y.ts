import type { SxProps, Theme } from '@mui/material/styles';

/**
 * Esconde um elemento visualmente, mas o mantém acessível a leitores de tela.
 * Usado para dar contexto (tabelas alternativas de gráfico, títulos de página)
 * a quem navega por leitor de tela sem poluir o visual.
 *
 * Tipado com `satisfies` (não `: SxProps`) de propósito: mantém o tipo concreto
 * do objeto, então dá para espalhá-lo com `...` dentro de outro `sx`.
 */
export const visualmenteOculto = {
  position: 'absolute',
  // ATENÇÃO: no `sx` do MUI, `width: 1` é 100% (valores de 0 a 1 viram porcentagem) e
  // `margin: -1` é -8px (múltiplo do espaçamento). Aqui precisam ser pixels de verdade,
  // senão o elemento "oculto" ocupa a tela inteira e cria rolagem lateral e vertical.
  width: '1px',
  height: '1px',
  padding: 0,
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  border: 0,
} satisfies SxProps<Theme>;
