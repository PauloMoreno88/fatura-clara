import Box from '@mui/material/Box';

import { identidadeDoBanco } from '../lib/cores';

/**
 * Etiqueta discreta com o banco de origem do gasto: fundo claro, texto escuro e uma bolinha
 * na cor de referência do banco. A cor da marca aparece só na bolinha, para não poluir a lista.
 */
export function TagBanco({
  banco,
  avulso = false,
}: {
  banco: string | undefined;
  avulso?: boolean;
}) {
  // Fatura antiga, de antes do app registrar o banco: sem tag, em vez de uma tag errada.
  if (!banco && !avulso) return null;
  const { fundo, tinta, curto } = identidadeDoBanco(banco);
  return (
    <Box
      component="span"
      title={banco ?? undefined}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        maxWidth: '100%',
        height: 22,
        pl: 0.875,
        pr: 1,
        borderRadius: '11px',
        // Cor da marca a 10% sobre o papel: tom claro, sem competir com o resto da linha.
        bgcolor: `${fundo}1A`,
        color: tinta,
        fontSize: 11.5,
        fontWeight: 500,
        lineHeight: 1,
        whiteSpace: 'nowrap',
        // Na impressão o fundo some por padrão; mantém a bolinha e o tom.
        printColorAdjust: 'exact',
        WebkitPrintColorAdjust: 'exact',
      }}
    >
      <Box
        component="span"
        aria-hidden
        sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: fundo, flexShrink: 0 }}
      />
      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {curto}
      </Box>
    </Box>
  );
}
