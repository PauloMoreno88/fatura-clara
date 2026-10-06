import Box from '@mui/material/Box';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import { identidadeDoBanco } from '../lib/cores';
import { formatarBrl, formatarDiaMes } from '../lib/formato';
import { dinheiro } from '../theme/theme';
import type { Transacao } from '../types';
import type { ReactElement } from 'react';

const ROTULO_ORIGEM: Partial<Record<Transacao['origem'], string>> = {
  manual: 'Adicionado por você',
  estorno: 'Estorno',
  fixa: 'Despesa fixa',
};

/**
 * Balão que mostra o nome completo do gasto, sem corte, mais os detalhes da linha.
 * No celular abre ao tocar no nome.
 */
export function DicaDoGasto({
  transacao,
  children,
}: {
  transacao: Transacao;
  children: ReactElement;
}) {
  const detalhes = [
    transacao.data ? formatarDiaMes(transacao.data) : null,
    transacao.parcelamento
      ? `parcela ${transacao.parcelamento.parcelaAtual} de ${transacao.parcelamento.parcelaTotal}`
      : null,
    ROTULO_ORIGEM[transacao.origem] ?? null,
  ].filter(Boolean);

  const conteudo = (
    <Box sx={{ py: 0.25, maxWidth: 300 }}>
      <Typography
        sx={{
          fontSize: 13.5,
          fontWeight: 600,
          lineHeight: 1.35,
          overflowWrap: 'anywhere',
        }}
      >
        {transacao.descricao}
      </Typography>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 2,
          mt: 0.75,
        }}
      >
        <Typography sx={{ ...dinheiro, fontSize: 14, color: '#FFE27A' }}>
          {formatarBrl(transacao.valor)}
        </Typography>
        <Typography sx={{ fontSize: 12, opacity: 0.78, textAlign: 'right' }}>
          {transacao.categoria}
        </Typography>
      </Box>
      {(transacao.banco || detalhes.length > 0) && (
        <Box
          sx={{
            mt: 0.75,
            pt: 0.75,
            borderTop: '1px solid rgba(255,255,255,.16)',
            fontSize: 12,
            opacity: 0.78,
            lineHeight: 1.45,
          }}
        >
          {transacao.banco && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Box
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: '2px',
                  bgcolor: identidadeDoBanco(transacao.banco).fundo,
                  outline: '1px solid rgba(255,255,255,.5)',
                }}
              />
              {transacao.banco}
            </Box>
          )}
          {detalhes.length > 0 && <Box>{detalhes.join(' · ')}</Box>}
        </Box>
      )}
    </Box>
  );

  return (
    <Tooltip
      title={conteudo}
      arrow
      placement="top-start"
      enterDelay={250}
      enterNextDelay={150}
      enterTouchDelay={0}
      leaveTouchDelay={3000}
      slotProps={{
        tooltip: {
          sx: {
            bgcolor: '#1F2A2D',
            color: '#fff',
            px: 1.75,
            py: 1.25,
            borderRadius: '10px',
            boxShadow: '0 10px 30px rgba(20,32,36,.28)',
            fontFamily: 'inherit',
          },
        },
        arrow: { sx: { color: '#1F2A2D' } },
      }}
    >
      {children}
    </Tooltip>
  );
}
