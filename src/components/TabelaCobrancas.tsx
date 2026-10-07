import PersonOutlineIcon from '@mui/icons-material/PersonOutlined';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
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
export function TabelaCobrancas({
  cobrancas,
  recebidas = [],
  onAlternarRecebida,
}: {
  cobrancas: CobrancaDaPessoa[];
  /** Pessoas que já pagaram o que deviam. */
  recebidas?: readonly string[];
  onAlternarRecebida?: (pessoa: string) => void;
}) {
  const jaRecebeu = (pessoa: string) =>
    recebidas.some((r) => r.toLowerCase() === pessoa.toLowerCase());
  const totalGeral = cobrancas.reduce((soma, c) => soma + c.total, 0);
  const totalRecebido = cobrancas
    .filter((c) => jaRecebeu(c.pessoa))
    .reduce((soma, c) => soma + c.total, 0);
  const aReceber = totalGeral - totalRecebido;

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
                  <Typography
                    sx={{
                      ...dinheiro,
                      fontSize: 16,
                      flexShrink: 0,
                      color: jaRecebeu(c.pessoa) ? '#1A6B3E' : undefined,
                    }}
                  >
                    {formatarBrl(c.total)}
                  </Typography>
                  {onAlternarRecebida && (
                    <FormControlLabel
                      control={
                        <Checkbox
                          size="small"
                          checked={jaRecebeu(c.pessoa)}
                          onChange={() => onAlternarRecebida(c.pessoa)}
                          sx={{ py: 0 }}
                        />
                      }
                      label="Já recebi"
                      sx={{
                        mr: 0,
                        flexShrink: 0,
                        '& .MuiFormControlLabel-label': { fontSize: 13, fontWeight: 600 },
                        '@media print': { display: 'none' },
                      }}
                    />
                  )}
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
              {totalRecebido > 0
                ? `Recebido ${formatarBrl(totalRecebido)} de ${formatarBrl(totalGeral)} · falta receber`
                : 'Total a receber'}
            </Typography>
            <Typography sx={{ ...dinheiro, fontSize: 19 }}>
              {formatarBrl(aReceber)}
            </Typography>
          </Box>
        </>
      )}
    </Paper>
  );
}
