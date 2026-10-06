import Box from '@mui/material/Box';

import { identidadeDoBanco } from '../lib/cores';

/** Etiqueta com o banco de origem do gasto, na cor de referência do banco. */
export function TagBanco({ banco }: { banco: string | undefined }) {
  const { fundo, texto, curto } = identidadeDoBanco(banco);
  return (
    <Box
      component="span"
      title={banco ?? undefined}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        maxWidth: '100%',
        height: 22,
        px: 1,
        borderRadius: '6px',
        bgcolor: fundo,
        color: texto,
        fontSize: 11.5,
        fontWeight: 600,
        lineHeight: 1,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        // Na impressão o fundo colorido some por padrão; mantém a cor do banco.
        printColorAdjust: 'exact',
        WebkitPrintColorAdjust: 'exact',
      }}
    >
      {curto}
    </Box>
  );
}
