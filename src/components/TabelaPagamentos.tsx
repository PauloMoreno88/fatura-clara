import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';

import { PREFIXO_ID_FIXA } from '../lib/despesasFixas';
import { formatarBrl, formatarCompetencia } from '../lib/formato';
import { TagBanco } from './TagBanco';
import { cores, dinheiro } from '../theme/theme';
import type { BancoAgregado } from '../lib/agregados';
import type { Transacao } from '../types';

interface Linha {
  chave: string;
  rotulo: React.ReactNode;
  detalhe?: string;
  valor: number;
  paga: boolean;
  aoAlternar: () => void;
  rotuloAcessivel: string;
}

/**
 * Controle de pagamento do mês: a fatura de cada banco, os gastos adicionados à mão e as
 * despesas fixas, cada um com a caixa "paga". O rodapé soma o que já foi pago e o que falta.
 */
export function TabelaPagamentos({
  bancos,
  bancosPagos,
  onAlternarBanco,
  manuais,
  onAlternarManual,
  fixas,
  fixasPagas,
  onAlternarFixa,
  erroFixas,
  mes,
}: {
  /** Um item por banco com fatura (gastos manuais e fixas ficam de fora). */
  bancos: BancoAgregado[];
  bancosPagos: readonly string[];
  onAlternarBanco: (banco: string) => void;
  /** Gastos adicionados à mão (`origem: 'manual'`); o "pago" fica em cada um. */
  manuais: Transacao[];
  onAlternarManual: (id: string) => void;
  /** Transações geradas por `comoTransacoes` (id com o prefixo `fixa-`); vazio sem login ou sem mês. */
  fixas: Transacao[];
  fixasPagas: ReadonlySet<string>;
  onAlternarFixa: (despesaId: string) => void;
  erroFixas: boolean;
  mes?: string;
}) {
  const linhasBancos: Linha[] = bancos.map((b) => ({
    chave: `banco-${b.banco}`,
    rotulo: <TagBanco banco={b.banco} avulso={false} />,
    detalhe: `fatura · ${b.quantidade} ${b.quantidade === 1 ? 'transação' : 'transações'}`,
    valor: b.total,
    paga: bancosPagos.includes(b.banco),
    aoAlternar: () => onAlternarBanco(b.banco),
    rotuloAcessivel: `Fatura ${b.banco} paga`,
  }));
  const linhasManuais: Linha[] = manuais.map((t) => ({
    chave: t.id,
    rotulo: t.descricao,
    detalhe: `adicionado à mão · ${t.categoria}`,
    valor: t.valor,
    paga: t.pago === true,
    aoAlternar: () => onAlternarManual(t.id),
    rotuloAcessivel: `${t.descricao} pago`,
  }));
  const linhasFixas: Linha[] = fixas.map((t) => {
    const id = t.id.slice(PREFIXO_ID_FIXA.length);
    return {
      chave: t.id,
      rotulo: t.descricao,
      detalhe: `fixa · ${t.categoria}`,
      valor: t.valor,
      paga: fixasPagas.has(id),
      aoAlternar: () => onAlternarFixa(id),
      rotuloAcessivel: `${t.descricao} paga`,
    };
  });

  const todas = [...linhasBancos, ...linhasManuais, ...linhasFixas];
  if (todas.length === 0) return null;

  const total = todas.reduce((soma, l) => soma + l.valor, 0);
  const totalPago = todas.filter((l) => l.paga).reduce((soma, l) => soma + l.valor, 0);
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
        <PaymentsOutlinedIcon color="primary" />
        <Typography sx={{ fontWeight: 700, fontSize: 16 }}>Pagamentos do mês</Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ flexBasis: { xs: '100%', sm: 'auto' } }}
        >
          {mes ? `${formatarCompetencia(mes) ?? mes}: ` : ''}marque o que já foi pago
        </Typography>
      </Box>

      {erroFixas && (
        <Alert severity="warning" sx={{ m: 2, mb: 0 }}>
          Não foi possível atualizar o pagamento da despesa fixa. Tente de novo.
        </Alert>
      )}

      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {todas.map((l, i) => (
          <Box component="li" key={l.chave}>
            {i > 0 && <Divider />}
            <Box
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
                checked={l.paga}
                onChange={l.aoAlternar}
                slotProps={{ input: { 'aria-label': l.rotuloAcessivel } }}
              />
              <Box
                sx={{
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'baseline',
                  flexWrap: 'wrap',
                  columnGap: 1,
                  fontSize: 14.5,
                  fontWeight: 500,
                  overflowWrap: 'anywhere',
                  color: l.paga ? 'text.secondary' : 'text.primary',
                  textDecoration: l.paga ? 'line-through' : 'none',
                }}
              >
                {l.rotulo}
                {l.detalhe && (
                  <Box
                    component="span"
                    sx={{
                      color: 'text.secondary',
                      fontSize: 12.5,
                      textDecoration: 'none',
                    }}
                  >
                    {l.detalhe}
                  </Box>
                )}
              </Box>
              <Typography
                sx={{
                  ...dinheiro,
                  fontSize: 14,
                  flexShrink: 0,
                  color: l.paga ? '#1A6B3E' : undefined,
                }}
              >
                {formatarBrl(l.valor)}
              </Typography>
            </Box>
          </Box>
        ))}
      </Box>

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
