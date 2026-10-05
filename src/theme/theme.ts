import { createTheme } from '@mui/material/styles';

/**
 * Tema do Fatura Clara.
 *
 * Ideia visual: a fatura passada a limpo com marca-texto. O papel é frio e
 * quase branco, a tinta é um verde bem escuro, e o amarelo do marca-texto é o
 * único destaque que não é cor de categoria.
 *
 * Valores em reais usam sempre a fonte de extrato (`dinheiro`), como numa
 * fatura impressa. O resto do texto usa a Bricolage Grotesque.
 *
 * Decisão de privacidade: as fontes são empacotadas no app (pacotes
 * @fontsource, importados em `Provedores.tsx`). Nada é buscado em servidor de
 * terceiro — um site que promete "o arquivo não sai do seu navegador" não
 * deveria avisar o Google Fonts de que você chegou.
 *
 * As cores da marca vêm do logo (`public/logo.png`): verde-azulado e grafite. Para ajustar,
 * troque só os valores de `cores`.
 */
export const cores = {
  tinta: '#26303A',
  marca: '#0A6E6C',
  marcaEscura: '#085A59',
  marcaClara: '#E1F0EF',
  /** Tom claro da marca: bordas tracejadas, barras "inativas". */
  marcaSuave: '#A8CBC9',
  papel: '#F6F7F7',
  folha: '#FFFFFF',
  marcaTexto: '#FFE36E',
  linha: '#DDE3E5',
  linhaSuave: '#EDF0F1',
  textoSecundario: '#566470',
  positivo: '#2E7D57',
} as const;

const FAMILIA_TEXTO = [
  "'Bricolage Grotesque Variable'",
  'system-ui',
  '-apple-system',
  'Segoe UI',
  'Roboto',
  'Arial',
  'sans-serif',
].join(', ');

export const FAMILIA_EXTRATO = ["'IBM Plex Mono'", 'ui-monospace', 'Consolas', 'monospace'].join(
  ', '
);

/** Estilo para qualquer valor em reais: tipo de extrato, algarismos alinhados. */
export const dinheiro = {
  fontFamily: FAMILIA_EXTRATO,
  fontVariantNumeric: 'tabular-nums',
  fontWeight: 600,
} as const;

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: cores.marca, light: '#4F9E9C', dark: cores.marcaEscura },
    secondary: { main: cores.positivo, light: '#E8F3EC', dark: '#1D5C3B' },
    background: { default: cores.papel, paper: cores.folha },
    text: { primary: cores.tinta, secondary: cores.textoSecundario },
    divider: cores.linha,
  },

  shape: { borderRadius: 10 },

  typography: {
    fontFamily: FAMILIA_TEXTO,
    h1: { fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.08, letterSpacing: '-0.03em' },
    h2: { fontSize: '2rem', fontWeight: 700, lineHeight: 1.15, letterSpacing: '-0.025em' },
    h3: { fontSize: '1.5rem', fontWeight: 650, lineHeight: 1.2, letterSpacing: '-0.02em' },
    button: { textTransform: 'none', fontWeight: 600 },
  },

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { WebkitFontSmoothing: 'antialiased', textRendering: 'optimizeLegibility' },
        // Selecionar texto vira um grifo, como na ideia do produto.
        '::selection': { backgroundColor: cores.marcaTexto, color: cores.tinta },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 8,
          '&.Mui-focusVisible': { outline: `2px solid ${cores.marca}`, outlineOffset: 2 },
        },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { border: `1px solid ${cores.linha}` } },
    },
    MuiChip: { styleOverrides: { root: { borderRadius: 6, fontWeight: 600 } } },
    MuiToggleButton: { styleOverrides: { root: { borderRadius: 8 } } },
    MuiLink: {
      styleOverrides: { root: { '&.Mui-focusVisible': { outline: `2px solid ${cores.marca}` } } },
    },
  },
});
