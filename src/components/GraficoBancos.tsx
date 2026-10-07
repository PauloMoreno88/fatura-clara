import { useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { identidadeDoBanco } from '../lib/cores';
import { formatarBrl, formatarPorcentagem } from '../lib/formato';
import { cores, dinheiro } from '../theme/theme';
import type { BancoAgregado } from '../lib/agregados';

/**
 * Gasto por banco: uma barra por banco, na cor de referência dele, em CSS puro.
 * O nome e o valor ficam escritos ao lado da barra, então a cor nunca é a única pista.
 */
export function GraficoBancos({ dados }: { dados: BancoAgregado[] }) {
  const [foco, setFoco] = useState<string | null>(null);

  return (
    <Stack spacing={2.25} component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {dados.map((d, i) => {
        const { fundo } = identidadeDoBanco(d.banco);
        const esmaecido = foco !== null && foco !== d.banco;
        const rotuloQuantidade = `${d.quantidade} ${d.quantidade === 1 ? 'transação' : 'transações'}`;
        return (
          <Box
            component="li"
            key={d.banco}
            tabIndex={0}
            onMouseEnter={() => setFoco(d.banco)}
            onMouseLeave={() => setFoco(null)}
            onFocus={() => setFoco(d.banco)}
            onBlur={() => setFoco(null)}
            aria-label={`${d.banco}: ${formatarBrl(d.total)}, ${formatarPorcentagem(d.fracao)} da fatura, ${rotuloQuantidade}`}
            sx={{
              opacity: esmaecido ? 0.45 : 1,
              transition: 'opacity 150ms',
              borderRadius: '6px',
              outlineOffset: 4,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5, mb: 0.75 }}>
              <Typography
                sx={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#334040',
                  flex: 1,
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {d.banco}
              </Typography>
              <Typography sx={{ ...dinheiro, fontSize: 14 }}>
                {formatarBrl(d.total)}
              </Typography>
              <Typography
                sx={{
                  ...dinheiro,
                  fontSize: 12.5,
                  color: 'text.secondary',
                  fontWeight: 500,
                  width: 40,
                  textAlign: 'right',
                }}
              >
                {formatarPorcentagem(d.fracao)}
              </Typography>
            </Box>
            <Box
              sx={{
                height: 10,
                bgcolor: cores.linhaSuave,
                borderRadius: '5px',
                overflow: 'hidden',
              }}
            >
              <Box
                sx={{
                  width: `${Math.max(d.fracao * 100, 1.5).toFixed(1)}%`,
                  height: '100%',
                  bgcolor: fundo,
                  borderRadius: '5px',
                  transformOrigin: 'left',
                  animation: `fc-crescer 700ms cubic-bezier(.3,.7,.2,1) ${i * 90}ms backwards`,
                  printColorAdjust: 'exact',
                  WebkitPrintColorAdjust: 'exact',
                }}
              />
            </Box>
            <Typography sx={{ fontSize: 12, color: 'text.secondary', mt: 0.5 }}>
              {rotuloQuantidade}
            </Typography>
          </Box>
        );
      })}
    </Stack>
  );
}
