import { useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { CATEGORIAS } from '../types';
import type { Categoria } from '../types';
import { gastoFuturoSchema, ganhoFuturoSchema } from '../lib/visaoFutura';
import type { GastoFuturo, GanhoFuturo } from '../lib/visaoFutura';

export type EdicaoFutura =
  { tipo: 'gasto'; item: GastoFuturo } | { tipo: 'ganho'; item: GanhoFuturo };
export function DialogoEditarFuturo({
  edicao,
  onFechar,
  onSalvar,
}: {
  edicao: EdicaoFutura;
  onFechar: () => void;
  onSalvar: (edicao: EdicaoFutura) => void;
}) {
  const [descricao, setDescricao] = useState(edicao.item.descricao);
  const [valor, setValor] = useState(String(edicao.item.valor).replace('.', ','));
  const [categoria, setCategoria] = useState<Categoria>(
    edicao.tipo === 'gasto' ? edicao.item.categoria : 'Outros'
  );
  const [banco, setBanco] = useState(
    edicao.tipo === 'gasto' ? (edicao.item.banco ?? '') : ''
  );
  const [data, setData] = useState(
    edicao.tipo === 'gasto' ? (edicao.item.data ?? '') : ''
  );
  const [cobrarDe, setCobrarDe] = useState(
    edicao.tipo === 'gasto' ? (edicao.item.cobrarDe ?? '') : ''
  );
  const [parcela, setParcela] = useState(
    edicao.tipo === 'gasto' ? String(edicao.item.parcelamento?.parcelaAtual ?? '') : ''
  );
  const [parcelas, setParcelas] = useState(
    edicao.tipo === 'gasto' ? String(edicao.item.parcelamento?.parcelaTotal ?? '') : ''
  );
  const [erro, setErro] = useState('');
  function salvar() {
    const texto = valor.trim();
    const numero = Number(
      texto.includes(',') ? texto.replace(/\./g, '').replace(',', '.') : texto
    );
    if (!valor.trim()) {
      setErro('Informe um valor.');
      return;
    }
    if (edicao.tipo === 'ganho') {
      const validado = ganhoFuturoSchema.safeParse({
        ...edicao.item,
        descricao,
        valor: numero,
      });
      if (!validado.success || numero < 0) {
        setErro('Informe uma descrição e um valor de renda válido (zero ou maior).');
        return;
      }
      onSalvar({ tipo: 'ganho', item: validado.data });
    } else {
      const validado = gastoFuturoSchema.safeParse({
        ...edicao.item,
        descricao,
        valor: numero,
        categoria,
        banco: banco.trim() || undefined,
        data: data || undefined,
        cobrarDe: cobrarDe.trim() || undefined,
        parcelamento:
          parcela || parcelas
            ? { parcelaAtual: Number(parcela), parcelaTotal: Number(parcelas) }
            : undefined,
      });
      if (!validado.success) {
        setErro(
          'Confira os campos. A parcela atual deve estar entre 1 e o total de parcelas.'
        );
        return;
      }
      onSalvar({ tipo: 'gasto', item: validado.data });
    }
  }
  return (
    <Dialog
      open
      onClose={onFechar}
      fullWidth
      maxWidth="sm"
      aria-labelledby="editar-futuro-titulo"
    >
      <DialogTitle id="editar-futuro-titulo">
        {edicao.tipo === 'ganho' ? 'Renda prevista' : 'Gasto previsto'}
      </DialogTitle>
      <DialogContent>
        <Stack
          component="form"
          id="form-editar-futuro"
          spacing={2}
          sx={{ pt: 1 }}
          onSubmit={(e) => {
            e.preventDefault();
            salvar();
          }}
        >
          <TextField
            autoFocus
            label="Descrição"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            slotProps={{ htmlInput: { maxLength: edicao.tipo === 'ganho' ? 100 : 200 } }}
          />
          <TextField
            label="Valor (R$)"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            helperText={
              edicao.tipo === 'gasto'
                ? 'Use vírgula para os centavos. Valores negativos representam créditos.'
                : 'Use vírgula para os centavos.'
            }
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          />
          {edicao.tipo === 'gasto' && (
            <>
              <TextField
                select
                label="Categoria"
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as Categoria)}
              >
                {CATEGORIAS.map((c) => (
                  <MenuItem key={c} value={c}>
                    {c}
                  </MenuItem>
                ))}
              </TextField>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  label="Banco (opcional)"
                  value={banco}
                  onChange={(e) => setBanco(e.target.value)}
                  sx={{ flex: 1 }}
                  slotProps={{ htmlInput: { maxLength: 40 } }}
                />
                <TextField
                  type="date"
                  label="Data prevista (opcional)"
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                  sx={{ flex: 1 }}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              </Stack>
              <TextField
                label="Cobrar de (opcional)"
                value={cobrarDe}
                onChange={(e) => setCobrarDe(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 60 } }}
              />
              <Stack direction="row" spacing={2}>
                <TextField
                  label="Parcela atual"
                  value={parcela}
                  onChange={(e) => setParcela(e.target.value)}
                  slotProps={{ htmlInput: { inputMode: 'numeric' } }}
                  sx={{ flex: 1 }}
                />
                <TextField
                  label="Total de parcelas"
                  value={parcelas}
                  onChange={(e) => setParcelas(e.target.value)}
                  slotProps={{ htmlInput: { inputMode: 'numeric' } }}
                  sx={{ flex: 1 }}
                />
              </Stack>
            </>
          )}
          {erro && (
            <Typography role="alert" sx={{ color: 'error.main', fontSize: 14 }}>
              {erro}
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onFechar}>Cancelar</Button>
        <Button type="submit" form="form-editar-futuro" variant="contained">
          Aplicar alteração
        </Button>
      </DialogActions>
    </Dialog>
  );
}
