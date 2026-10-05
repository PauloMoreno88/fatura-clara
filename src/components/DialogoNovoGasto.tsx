import { useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';

import { converterValorBr } from '../lib/formato';
import { CATEGORIAS } from '../types';
import type { Categoria } from '../types';
import type { NovoGastoManual } from '../lib/editarRelatorio';

/**
 * Diálogo para adicionar um gasto que não veio na fatura (seção 9.3).
 * Tudo em memória — o gasto entra no relatório da sessão, nada é enviado.
 */
export function DialogoNovoGasto({
  aberto,
  onFechar,
  onAdicionar,
}: {
  aberto: boolean;
  onFechar: () => void;
  onAdicionar: (gasto: NovoGastoManual) => void;
}) {
  const [descricao, setDescricao] = useState('');
  const [valorTexto, setValorTexto] = useState('');
  const [categoria, setCategoria] = useState<Categoria>('Outros');
  const [tentouEnviar, setTentouEnviar] = useState(false);

  const valor = converterValorBr(valorTexto);
  const descricaoValida = descricao.trim().length > 0;
  const valorValido = valor !== null && valor > 0;

  function limpar() {
    setDescricao('');
    setValorTexto('');
    setCategoria('Outros');
    setTentouEnviar(false);
  }

  function confirmar() {
    setTentouEnviar(true);
    if (!descricaoValida || !valorValido) return;

    onAdicionar({ descricao, valor, categoria });
    limpar();
    onFechar();
  }

  function fechar() {
    limpar();
    onFechar();
  }

  return (
    <Dialog open={aberto} onClose={fechar} fullWidth maxWidth="xs">
      <DialogTitle>Adicionar gasto</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Descrição"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            error={tentouEnviar && !descricaoValida}
            helperText={tentouEnviar && !descricaoValida ? 'Informe uma descrição.' : ' '}
            fullWidth
            autoFocus
          />
          <TextField
            label="Valor"
            value={valorTexto}
            onChange={(e) => setValorTexto(e.target.value)}
            error={tentouEnviar && !valorValido}
            helperText={
              tentouEnviar && !valorValido
                ? 'Informe um valor maior que zero.'
                : 'Ex.: 45,90'
            }
            slotProps={{ input: { inputMode: 'decimal' } }}
            fullWidth
          />
          <TextField
            select
            label="Categoria"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value as Categoria)}
            fullWidth
          >
            {CATEGORIAS.map((c) => (
              <MenuItem key={c} value={c}>
                {c}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={fechar}>Cancelar</Button>
        <Button variant="contained" onClick={confirmar}>
          Adicionar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
