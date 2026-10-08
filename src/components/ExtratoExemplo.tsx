import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import { PapelDeExtrato } from './PapelDeExtrato';
import { CORES_CATEGORIA } from '../lib/cores';
import { formatarBrl, formatarPorcentagem } from '../lib/formato';
import { cores, dinheiro, FAMILIA_EXTRATO } from '../theme/theme';
import type { Categoria } from '../types';

/**
 * Extrato de exemplo da tela inicial — o momento visual do produto.
 *
 * Mostra, com dados fictícios, o que o app faz: cada lançamento da fatura
 * ganha o marcador da sua categoria e o resultado vira uma barra de composição.
 * A sequência roda uma vez ao abrir a página (e não roda com "reduzir
 * movimento"). É ilustração: fica escondido de leitores de tela.
 */

interface Linha {
  dia: string;
  descricao: string;
  valor: number;
  categoria: Categoria;
}

const LINHAS: Linha[] = [
  {
    dia: '12/09',
    descricao: 'SUPERMERCADO BOM PRECO',
    valor: 187.4,
    categoria: 'Mercado',
  },
  { dia: '13/09', descricao: 'UBER *TRIP', valor: 23.9, categoria: 'Transporte' },
  { dia: '14/09', descricao: 'IFOOD *PIZZARIA', valor: 64.8, categoria: 'Alimentação' },
  { dia: '15/09', descricao: 'NETFLIX.COM', valor: 55.9, categoria: 'Assinaturas' },
  { dia: '17/09', descricao: 'DROGARIA SAO JOAO', valor: 42.35, categoria: 'Saúde' },
  {
    dia: '18/09',
    descricao: 'LOJA ROUPAS PARC 3/6',
    valor: 129.9,
    categoria: 'Vestuário',
  },
];

const TOTAL = LINHAS.reduce((soma, l) => soma + l.valor, 0);
const MAIOR = LINHAS.reduce((a, b) => (b.valor > a.valor ? b : a));

const PASSO_MS = 260;
const INICIO_MS = 500;

export function ExtratoExemplo() {
  const [ativo, setAtivo] = useState(false);

  useEffect(() => {
    const quadro = requestAnimationFrame(() => setAtivo(true));
    return () => cancelAnimationFrame(quadro);
  }, []);

  const fimDosMarcadores = INICIO_MS + LINHAS.length * PASSO_MS;

  return (
    <Box aria-hidden sx={{ maxWidth: 440, mx: { xs: 0, md: 'auto' }, width: '100%' }}>
      <PapelDeExtrato>
        <Typography
          sx={{
            fontFamily: FAMILIA_EXTRATO,
            fontSize: 12.5,
            color: 'text.secondary',
            mb: 2,
          }}
        >
          Fatura de setembro
        </Typography>

        <Box sx={{ display: 'grid', rowGap: 1.25 }}>
          {LINHAS.map((linha, i) => (
            <Box
              key={linha.descricao}
              sx={{
                display: 'grid',
                gridTemplateColumns: 'auto 1fr auto',
                columnGap: { xs: 1.25, sm: 1.75 },
                alignItems: 'baseline',
                fontFamily: FAMILIA_EXTRATO,
                fontSize: { xs: 12, sm: 13 },
              }}
            >
              <Box component="span" sx={{ color: 'text.secondary' }}>
                {linha.dia}
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  minWidth: 0,
                  alignSelf: 'center',
                }}
              >
                {/* Marcador: o quadradinho na cor da categoria surge, uma linha de cada vez. */}
                <Box
                  component="span"
                  sx={{
                    width: 9,
                    height: 9,
                    borderRadius: '3px',
                    flexShrink: 0,
                    bgcolor: CORES_CATEGORIA[linha.categoria],
                    transform: ativo ? 'scale(1)' : 'scale(0)',
                    transition: `transform 360ms cubic-bezier(.3,1.4,.4,1) ${INICIO_MS + i * PASSO_MS}ms`,
                    '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
                  }}
                />
                <Box
                  component="span"
                  sx={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {linha.descricao}
                </Box>
              </Box>
              <Box
                component="span"
                sx={{ ...dinheiro, fontWeight: 500, textAlign: 'right' }}
              >
                {linha.valor.toFixed(2).replace('.', ',')}
              </Box>
            </Box>
          ))}
        </Box>

        <Box sx={{ borderTop: `1px dashed ${cores.linha}`, mt: 2, pt: 1.75 }}>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
            }}
          >
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Total</Typography>
            <Typography sx={{ ...dinheiro, fontSize: 20 }}>
              {formatarBrl(TOTAL)}
            </Typography>
          </Box>

          {/* Composição: cada fatia nasce depois que o marcador da sua linha aparece. */}
          <Box
            sx={{
              display: 'flex',
              height: 10,
              borderRadius: '5px',
              overflow: 'hidden',
              mt: 1.5,
              gap: '2px',
            }}
          >
            {LINHAS.map((linha, i) => (
              <Box
                key={linha.descricao}
                sx={{
                  bgcolor: CORES_CATEGORIA[linha.categoria],
                  width: `${(linha.valor / TOTAL) * 100}%`,
                  transformOrigin: 'left',
                  transform: ativo ? 'scaleX(1)' : 'scaleX(0)',
                  transition: `transform 420ms cubic-bezier(.3,.7,.2,1) ${fimDosMarcadores + i * 70}ms`,
                  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
                }}
              />
            ))}
          </Box>

          <Typography
            sx={{
              mt: 1.25,
              fontSize: 13,
              color: 'text.secondary',
              opacity: ativo ? 1 : 0,
              transition: `opacity 300ms ease ${fimDosMarcadores + LINHAS.length * 70}ms`,
              '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
            }}
          >
            Maior gasto: <strong style={{ color: cores.tinta }}>{MAIOR.categoria}</strong>
            , {formatarPorcentagem(MAIOR.valor / TOTAL)} da fatura
          </Typography>
        </Box>
      </PapelDeExtrato>

      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: 'block', mt: 1.5 }}
      >
        Exemplo com dados fictícios.
      </Typography>
    </Box>
  );
}
