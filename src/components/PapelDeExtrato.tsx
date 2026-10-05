import type { ReactNode } from 'react';
import Box from '@mui/material/Box';

import { cores } from '../theme/theme';

/**
 * O "papel" do extrato: folha branca com a borda inferior rasgada, como um
 * recibo. Usado no extrato de exemplo da tela inicial e na tela de carregamento.
 */
export function PapelDeExtrato({ children }: { children: ReactNode }) {
  return (
    // A sombra fica no pai: a máscara serrilhada do papel cortaria a do filho.
    <Box sx={{ filter: 'drop-shadow(0 8px 14px rgba(14,42,45,.10))' }}>
      <Box
        sx={{
          bgcolor: 'background.paper',
          border: `1px solid ${cores.linha}`,
          borderBottom: 'none',
          borderRadius: '10px 10px 0 0',
          px: { xs: 2, sm: 2.75 },
          pt: 2.5,
          pb: 3.5,
          mask: 'conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 14px 100%',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
