import EventRepeatOutlinedIcon from '@mui/icons-material/EventRepeatOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { PREFIXO_ID_FIXA } from '../lib/despesasFixas';
import { formatarBrl, formatarCompetencia } from '../lib/formato';
import { cores, dinheiro } from '../theme/theme';
import type { Transacao } from '../types';

/**
 * Despesas fixas do mês com a marcação "paga". Cada despesa vira uma linha; o total pago
 * e o que falta pagar ficam no rodapé.
 */
export function TabelaDespesasFixasDoMes({
  fixas,
  mes,
  pagas,
  onAlternar,
  erro,
}: {
  /** Transações geradas por `comoTransacoes` (id com o prefixo `fixa-`). */
  fixas: Transacao[];
  mes: string;
  pagas: ReadonlySet<string>;
  onAlternar: (despesaId: string) => void;
  erro: boolean;
}) {
  const idDaRegra = (t: Transacao) => t.id.slice(PREFIXO_ID_FIXA.length);
  const total = fixas.reduce((soma, t) => soma + t.valor, 0);
  const totalPago = fixas
    .filter((t) => pagas.has(idDaRegra(t)))
    .reduce((soma, t) => soma + t.valor, 0);
  const falta = total - totalPago;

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
        <EventRepeatOutlinedIcon color="primary" />
        <Typography sx={{ fontWeight: 700, fontSize: 16 }}>Despesas fixas</Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ flexBasis: { xs: '100%', sm: 'auto' } }}
        >
          {formatarCompetencia(mes) ?? mes}: marque o que já foi pago
        </Typography>
      </Box>

      {erro && (
        <Alert severity="warning" sx={{ m: 2, mb: 0 }}>
          Não foi possível atualizar o pagamento. Tente de novo.
        </Alert>
      )}

      <Stack divider={<Divider />}>
        {fixas.map((t) => {
          const paga = pagas.has(idDaRegra(t));
          return (
            <Box
              key={t.id}
              component="label"
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                pl: 1.5,
                pr: 3,
                py: 0.75,
                cursor: 'pointer',
                '&:hover': { bgcolor: cores.papel },
              }}
            >
              <Checkbox
                checked={paga}
                onChange={() => onAlternar(idDaRegra(t))}
                slotProps={{ input: { 'aria-label': `${t.descricao} paga` } }}
              />
              <Typography
                sx={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: 14.5,
                  fontWeight: 500,
                  overflowWrap: 'anywhere',
                  color: paga ? 'text.secondary' : 'text.primary',
                  textDecoration: paga ? 'line-through' : 'none',
                }}
              >
                {t.descricao}
                <Box
                  component="span"
                  sx={{
                    color: 'text.secondary',
                    fontSize: 12.5,
                    ml: 1,
                    textDecoration: 'none',
                  }}
                >
                  {t.categoria}
                </Box>
              </Typography>
              <Typography
                sx={{
                  ...dinheiro,
                  fontSize: 14,
                  flexShrink: 0,
                  color: paga ? '#1A6B3E' : undefined,
                }}
              >
                {formatarBrl(t.valor)}
              </Typography>
            </Box>
          );
        })}
      </Stack>

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
          px: 3,
          py: 2,
          bgcolor: cores.papel,
        }}
      >
        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
          Pago{' '}
          <Box component="span" sx={{ ...dinheiro, fontSize: 14, color: '#1A6B3E' }}>
            {formatarBrl(totalPago)}
          </Box>{' '}
          de{' '}
          <Box component="span" sx={{ ...dinheiro, fontSize: 14 }}>
            {formatarBrl(total)}
          </Box>
        </Typography>
        <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
          {falta > 0.005 ? (
            <>
              Falta pagar{' '}
              <Box
                component="span"
                sx={{ ...dinheiro, fontSize: 14, color: 'text.primary' }}
              >
                {formatarBrl(falta)}
              </Box>
            </>
          ) : (
            'Tudo pago'
          )}
        </Typography>
      </Box>
    </Paper>
  );
}
