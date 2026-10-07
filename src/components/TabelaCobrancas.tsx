import PersonOutlineIcon from '@mui/icons-material/PersonOutlined';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { formatarBrl, formatarDiaMes } from '../lib/formato';
import { cores, dinheiro } from '../theme/theme';
import type { CobrancaDaPessoa } from '../lib/agregados';

/**
 * "Cobrar pessoas": o que outras pessoas gastaram no cartão, agrupado por quem deve.
 * Só lista os gastos marcados na listagem; o total da fatura não muda.
 */
export function TabelaCobrancas({ cobrancas }: { cobrancas: CobrancaDaPessoa[] }) {
  const totalGeral = cobrancas.reduce((soma, c) => soma + c.total, 0);

  return (
    <Paper sx={{ mt: 3, overflow: 'hidden' }}>
      <Box
        sx={{
          px: 3,
          py: 2.5,
          borderBottom: '1px solid #EEF0F2',
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          columnGap: 1.5,
          rowGap: 0.5,
        }}
      >
        <PersonOutlineIcon color="primary" />
        <Typography sx={{ fontWeight: 700, fontSize: 16 }}>Cobrar pessoas</Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ flexBasis: { xs: '100%', sm: 'auto' } }}
        >
          gastos de quem usou o seu cartão
        </Typography>
      </Box>

      {cobrancas.length === 0 ? (
        <Box sx={{ px: 3, py: 2.5 }}>
          <Typography variant="body2" color="text.secondary">
            Nenhum gasto marcado. Use o ícone de pessoa na linha de um gasto para dizer
            quem o fez.
          </Typography>
        </Box>
      ) : (
        <>
          <Stack divider={<Divider />}>
            {cobrancas.map((c) => (
              <Box key={c.pessoa} sx={{ px: 3, py: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
                  <Typography
                    sx={{
                      fontSize: 15,
                      fontWeight: 700,
                      flex: 1,
                      minWidth: 0,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {c.pessoa}
                  </Typography>
                  <Typography sx={{ ...dinheiro, fontSize: 16, flexShrink: 0 }}>
                    {formatarBrl(c.total)}
                  </Typography>
                </Box>
                <Stack
                  component="ul"
                  sx={{ listStyle: 'none', m: 0, mt: 1, p: 0 }}
                  spacing={0.5}
                >
                  {c.transacoes.map((t) => (
                    <Box
                      component="li"
                      key={t.id}
                      sx={{
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: 1.5,
                        fontSize: 13.5,
                        color: 'text.secondary',
                      }}
                    >
                      <Box
                        component="span"
                        sx={{ ...dinheiro, fontSize: 12.5, width: 40, flexShrink: 0 }}
                      >
                        {formatarDiaMes(t.data)}
                      </Box>
                      <Box
                        component="span"
                        sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}
                      >
                        {t.descricao}
                        {t.parcelamento &&
                          ` (${t.parcelamento.parcelaAtual}/${t.parcelamento.parcelaTotal})`}
                      </Box>
                      <Box
                        component="span"
                        sx={{ ...dinheiro, fontSize: 13, flexShrink: 0 }}
                      >
                        {formatarBrl(t.valor)}
                      </Box>
                    </Box>
                  ))}
                </Stack>
              </Box>
            ))}
          </Stack>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              px: 3,
              py: 2,
              bgcolor: cores.papel,
            }}
          >
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
              Total a receber
            </Typography>
            <Typography sx={{ ...dinheiro, fontSize: 19 }}>
              {formatarBrl(totalGeral)}
            </Typography>
          </Box>
        </>
      )}
    </Paper>
  );
}
