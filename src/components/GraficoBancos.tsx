import { useState } from 'react';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { BANCO_AVULSO, BANCO_NAO_INFORMADO, identidadeDoBanco } from '../lib/cores';
import { formatarBrl, formatarPorcentagem } from '../lib/formato';
import { cores, dinheiro } from '../theme/theme';
import type { BancoAgregado } from '../lib/agregados';

/**
 * Gasto por banco: uma barra por banco, na cor de referência dele, em CSS puro.
 * O nome e o valor ficam escritos ao lado da barra, então a cor nunca é a única pista.
 *
 * Com `onAlternarPago`, cada fatura (banco) ganha a marcação "Paga" e o gráfico mostra
 * quanto já foi pago. Gastos manuais e fixas não são uma fatura, então não têm a marcação.
 */
export function GraficoBancos({
  dados,
  pagos = [],
  onAlternarPago,
}: {
  dados: BancoAgregado[];
  pagos?: readonly string[];
  onAlternarPago?: (banco: string) => void;
}) {
  const [foco, setFoco] = useState<string | null>(null);
  const ehFatura = (banco: string) =>
    banco !== BANCO_AVULSO && banco !== BANCO_NAO_INFORMADO;
  const faturas = dados.filter((d) => ehFatura(d.banco));
  const totalFaturas = faturas.reduce((soma, d) => soma + d.total, 0);
  const totalPago = faturas
    .filter((d) => pagos.includes(d.banco))
    .reduce((soma, d) => soma + d.total, 0);

  return (
    <Stack spacing={2.25}>
      <Stack spacing={2.25} component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {dados.map((d, i) => {
          const { fundo } = identidadeDoBanco(d.banco);
          const esmaecido = foco !== null && foco !== d.banco;
          const rotuloQuantidade = `${d.quantidade} ${d.quantidade === 1 ? 'transação' : 'transações'}`;
          const paga = pagos.includes(d.banco);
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
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  mt: 0.5,
                  minHeight: 28,
                }}
              >
                <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                  {rotuloQuantidade}
                </Typography>
                {onAlternarPago && ehFatura(d.banco) && (
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={paga}
                        onChange={() => onAlternarPago(d.banco)}
                        slotProps={{ input: { 'aria-label': `Fatura ${d.banco} paga` } }}
                        sx={{ py: 0.25 }}
                      />
                    }
                    label="Paga"
                    sx={{
                      mr: 0,
                      '& .MuiFormControlLabel-label': {
                        fontSize: 12.5,
                        fontWeight: 600,
                        color: paga ? '#1A6B3E' : 'text.secondary',
                      },
                      '@media print': { display: 'none' },
                    }}
                  />
                )}
              </Box>
            </Box>
          );
        })}
      </Stack>
      {onAlternarPago && faturas.length > 0 && (
        <Typography
          sx={{
            fontSize: 13,
            color: 'text.secondary',
            pt: 1.5,
            borderTop: `1px solid ${cores.linhaSuave}`,
          }}
        >
          Pago{' '}
          <Box component="span" sx={{ ...dinheiro, fontSize: 13, color: '#1A6B3E' }}>
            {formatarBrl(totalPago)}
          </Box>{' '}
          de{' '}
          <Box component="span" sx={{ ...dinheiro, fontSize: 13 }}>
            {formatarBrl(totalFaturas)}
          </Box>
          {totalFaturas - totalPago > 0.005 && (
            <>
              {' · falta '}
              <Box component="span" sx={{ ...dinheiro, fontSize: 13 }}>
                {formatarBrl(totalFaturas - totalPago)}
              </Box>
            </>
          )}
        </Typography>
      )}
    </Stack>
  );
}
