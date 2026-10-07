import { useState } from 'react';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import MoreVertIcon from '@mui/icons-material/MoreVertOutlined';
import SwapHorizIcon from '@mui/icons-material/SwapHorizOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { identidadeDoBanco } from '../lib/cores';
import { formatarBrl, formatarPorcentagem } from '../lib/formato';
import { cores, dinheiro } from '../theme/theme';
import type { BancoAgregado } from '../lib/agregados';

/**
 * Gasto por banco: uma barra por banco, na cor de referência dele, em CSS puro.
 * O nome e o valor ficam escritos ao lado da barra, então a cor nunca é a única pista.
 *
 * Com `acoes`, cada banco de fatura ganha um menu para trocar a fatura ou tirar o banco
 * do relatório (gastos manuais e fixas não têm fatura, então ficam sem menu).
 */
export function GraficoBancos({
  dados,
  acoes,
}: {
  dados: BancoAgregado[];
  acoes?: {
    /** Bancos que vieram de uma fatura (os únicos com menu). */
    bancos: readonly string[];
    onTrocar: (banco: string) => void;
    onExcluir: (banco: string) => void;
    desabilitado?: boolean;
  };
}) {
  const [foco, setFoco] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ banco: string; ancora: HTMLElement } | null>(null);
  const comMenu = !!acoes && dados.some((d) => acoes.bancos.includes(d.banco));

  function escolher(acao: (banco: string) => void) {
    if (!menu) return;
    const { banco } = menu;
    setMenu(null);
    acao(banco);
  }

  return (
    <>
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
                {comMenu &&
                  (acoes.bancos.includes(d.banco) ? (
                    <IconButton
                      size="small"
                      aria-label={`Opções da fatura ${d.banco}`}
                      aria-haspopup="menu"
                      disabled={acoes.desabilitado}
                      onClick={(e) =>
                        setMenu({ banco: d.banco, ancora: e.currentTarget })
                      }
                      sx={{
                        // Fica na linha do texto sem empurrar a barra para baixo.
                        my: -0.75,
                        mr: -0.75,
                        color: '#9AA4A8',
                        '&:hover': { color: 'primary.main' },
                        '@media print': { display: 'none' },
                      }}
                    >
                      <MoreVertIcon fontSize="small" />
                    </IconButton>
                  ) : (
                    <Box sx={{ width: 30, mr: -0.75, flexShrink: 0 }} />
                  ))}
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

      <Menu anchorEl={menu?.ancora} open={menu !== null} onClose={() => setMenu(null)}>
        <MenuItem onClick={() => acoes && escolher(acoes.onTrocar)}>
          <ListItemIcon>
            <SwapHorizIcon fontSize="small" />
          </ListItemIcon>
          Trocar fatura
        </MenuItem>
        <MenuItem
          onClick={() => acoes && escolher(acoes.onExcluir)}
          sx={{ color: 'error.main' }}
        >
          <ListItemIcon sx={{ color: 'inherit' }}>
            <DeleteOutlineIcon fontSize="small" />
          </ListItemIcon>
          Excluir banco
        </MenuItem>
      </Menu>
    </>
  );
}
