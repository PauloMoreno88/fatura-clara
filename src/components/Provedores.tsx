import type { ReactNode } from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';

// Fontes empacotadas no app (sem requisição a terceiros). Ver comentário em theme.ts.
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-600.css';

import '../animacoes.css';
import { theme } from '../theme/theme';

/**
 * Provedores compartilhados pelas duas entradas do app (a aplicação principal
 * e a página estática de privacidade).
 */
export function Provedores({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
