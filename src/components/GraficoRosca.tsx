import { useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { CORES_CATEGORIA } from '../lib/cores';
import { formatarBrl, formatarPorcentagem } from '../lib/formato';
import { useNumeroAnimado } from '../lib/useNumeroAnimado';
import { cores, dinheiro } from '../theme/theme';
import type { CategoriaAgregada } from '../lib/agregados';

/**
 * Rosca (donut) com legenda por categoria.
 * Usa CSS conic-gradient — sem biblioteca externa, sem SVG.
 */
export function GraficoRosca({
  dados,
  total,
  quantidade,
}: {
  dados: CategoriaAgregada[];
  total: number;
  quantidade: number;
}) {
  // Categoria em foco (mouse ou teclado na legenda): as demais ficam esmaecidas na rosca.
  const [foco, setFoco] = useState<string | null>(null);
  const totalAnimado = useNumeroAnimado(total);

  // Monta os stops do conic-gradient
  let acc = 0;
  const stops = dados.map((d) => {
    const corBase = CORES_CATEGORIA[d.categoria] ?? '#8A8F98';
    const cor = foco !== null && foco !== d.categoria ? `${corBase}2E` : corBase;
    const start = total > 0 ? (acc / total) * 360 : 0;
    acc += d.total;
    const end = total > 0 ? (acc / total) * 360 : 0;
    return `${cor} ${start.toFixed(2)}deg ${end.toFixed(2)}deg`;
  });

  const gradient =
    stops.length > 0 ? `conic-gradient(${stops.join(', ')})` : 'conic-gradient(#E6E8EB 0deg 360deg)';

  return (
    <>
      {/* Rosca */}
      <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2.5 }}>
        <Box sx={{ position: 'relative', width: 192, height: 192 }}>
          <Box
            sx={{
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              background: gradient,
              // A rosca se desenha uma vez ao abrir (ver --fc-p em animacoes.css).
              maskImage: 'conic-gradient(#000 calc(var(--fc-p) * 360deg), transparent 0)',
              WebkitMaskImage: 'conic-gradient(#000 calc(var(--fc-p) * 360deg), transparent 0)',
              animation: 'fc-varrer 1000ms cubic-bezier(.3,.7,.2,1) both',
            }}
          />
          {/* Buraco central */}
          <Box
            sx={{
              position: 'absolute',
              inset: 32,
              borderRadius: '50%',
              bgcolor: 'background.paper',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'inset 0 1px 3px rgba(0,0,0,.05)',
            }}
          >
            <Typography sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 500, lineHeight: 1 }}>
              Total
            </Typography>
            <Typography sx={{ ...dinheiro, fontSize: 15, mt: 0.5, lineHeight: 1.1 }}>
              {formatarBrl(totalAnimado)}
            </Typography>
            <Typography sx={{ fontSize: 12, color: 'text.secondary', mt: 0.25 }}>
              {quantidade} transações
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Legenda (só no computador): no celular a lista logo abaixo já traz tudo. */}
      <Stack spacing={0} sx={{ display: { xs: 'none', md: 'flex' } }}>
        {dados.map((d) => {
          const cor = CORES_CATEGORIA[d.categoria] ?? '#8A8F98';
          return (
            <Box
              key={d.categoria}
              tabIndex={0}
              onMouseEnter={() => setFoco(d.categoria)}
              onMouseLeave={() => setFoco(null)}
              onFocus={() => setFoco(d.categoria)}
              onBlur={() => setFoco(null)}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                py: 0.5,
                px: 0.75,
                mx: -0.75,
                borderRadius: '6px',
                borderTop: '1px solid',
                borderColor: cores.linhaSuave,
                transition: 'background-color 150ms',
                '&:hover, &:focus-visible': { bgcolor: cores.papel, outline: 'none' },
                opacity: foco !== null && foco !== d.categoria ? 0.5 : 1,
              }}
            >
              <Box sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: cor, flexShrink: 0 }} />
              <Typography sx={{ fontSize: 14, fontWeight: 500, flex: 1, color: '#334040', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {d.categoria}
              </Typography>
              <Typography sx={{ ...dinheiro, fontSize: 12.5, color: 'text.secondary', fontWeight: 500, width: 38, textAlign: 'right' }}>
                {formatarPorcentagem(d.fracao)}
              </Typography>
            </Box>
          );
        })}
      </Stack>
    </>
  );
}
