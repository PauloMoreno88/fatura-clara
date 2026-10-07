import { useState } from 'react';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { converterValorBr, formatarBrl } from '../lib/formato';
import { dinheiro } from '../theme/theme';
import type { Ganho } from '../types';

const MAX_GANHOS = 50;

/**
 * Lista de ganhos do mês (salário, extras...). Cada ganho tem descrição e valor;
 * a soma alimenta o saldo e a renda comprometida. Salva junto com o mês, no histórico.
 */
export function CartaoDeGanhos({
  ganhos,
  onAdicionar,
  onRemover,
  resumo,
}: {
  ganhos: Ganho[];
  onAdicionar: (ganho: Ganho) => void;
  onRemover: (indice: number) => void;
  /** Saldo e % comprometido, mostrados ao lado quando há ganhos. */
  resumo?: React.ReactNode;
}) {
  const [descricao, setDescricao] = useState('');
  const [valorTexto, setValorTexto] = useState('');
  const [tentou, setTentou] = useState(false);

  const valor = converterValorBr(valorTexto);
  const valorValido = valor !== null && valor > 0;
  const total = ganhos.reduce((soma, g) => soma + g.valor, 0);

  function adicionar() {
    setTentou(true);
    if (valor === null || valor <= 0 || ganhos.length >= MAX_GANHOS) return;
    onAdicionar({ descricao: descricao.trim() || 'Ganho', valor });
    setDescricao('');
    setValorTexto('');
    setTentou(false);
  }

  return (
    <Paper
      sx={{
        p: { xs: '18px 20px', md: '18px 24px' },
        '@media print': { display: 'none' },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 3, flexWrap: 'wrap' }}>
        <Box sx={{ flex: 1, minWidth: 220 }}>
          <Typography sx={{ fontWeight: 600, fontSize: 15, mb: 0.25 }}>
            Seus ganhos{' '}
            <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>
              (opcional)
            </Box>
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Some salário e outras entradas para ver quanto da renda a fatura comprometeu.
          </Typography>
        </Box>
        {resumo}
      </Box>

      {ganhos.length > 0 && (
        <Stack
          component="ul"
          sx={{ listStyle: 'none', m: 0, mt: 2, p: 0 }}
          divider={<Box sx={{ borderTop: '1px solid #EEF0F2' }} />}
        >
          {ganhos.map((g, i) => (
            <Box
              component="li"
              key={`${i}-${g.descricao}`}
              sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.5 }}
            >
              <Typography
                sx={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: 14.5,
                  fontWeight: 500,
                  overflowWrap: 'anywhere',
                }}
              >
                {g.descricao}
              </Typography>
              <Typography sx={{ ...dinheiro, fontSize: 14, flexShrink: 0 }}>
                {formatarBrl(g.valor)}
              </Typography>
              <IconButton
                size="small"
                onClick={() => onRemover(i)}
                aria-label={`remover ganho ${g.descricao}`}
              >
                <DeleteOutlineIcon fontSize="small" />
              </IconButton>
            </Box>
          ))}
          <Box
            component="li"
            sx={{ display: 'flex', justifyContent: 'space-between', pt: 1 }}
          >
            <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>
              Total de ganhos
            </Typography>
            <Typography sx={{ ...dinheiro, fontSize: 15, mr: 5 }}>
              {formatarBrl(total)}
            </Typography>
          </Box>
        </Stack>
      )}

      <Box
        component="form"
        onSubmit={(e: React.FormEvent) => {
          e.preventDefault();
          adicionar();
        }}
        sx={{
          display: 'flex',
          gap: 1.5,
          flexWrap: 'wrap',
          mt: 2,
          alignItems: 'flex-start',
        }}
      >
        <TextField
          size="small"
          label="Descrição"
          placeholder="Ex.: Salário"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 100 } }}
          sx={{ flex: '1 1 160px' }}
        />
        <TextField
          size="small"
          label="Valor (R$)"
          placeholder="0,00"
          value={valorTexto}
          onChange={(e) => setValorTexto(e.target.value)}
          error={tentou && !valorValido}
          helperText={tentou && !valorValido ? 'Use vírgula: ex. 1.500,00' : undefined}
          slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          sx={{ flex: '0 1 140px' }}
        />
        <Button
          type="submit"
          variant="outlined"
          startIcon={<AddCircleOutlineIcon />}
          disabled={ganhos.length >= MAX_GANHOS}
          sx={{ height: 40, fontWeight: 600 }}
        >
          Adicionar
        </Button>
      </Box>
    </Paper>
  );
}
