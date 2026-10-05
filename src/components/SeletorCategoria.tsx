import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import type { SelectChangeEvent } from '@mui/material/Select';

import { CATEGORIAS } from '../types';
import type { Categoria } from '../types';

/**
 * Seletor compacto de categoria, usado para recategorizar uma transação inline
 * (seção 9.3). Estilizado para parecer um rótulo até a pessoa clicar.
 */
export function SeletorCategoria({
  valor,
  onMudar,
  rotulo,
}: {
  valor: Categoria;
  onMudar: (categoria: Categoria) => void;
  /** Contexto para leitores de tela, ex.: a descrição da transação. */
  rotulo?: string;
}) {
  return (
    <Select
      value={valor}
      onChange={(evento: SelectChangeEvent) => onMudar(evento.target.value as Categoria)}
      variant="standard"
      disableUnderline
      inputProps={{
        'aria-label': rotulo ? `Categoria de ${rotulo}` : 'Categoria da transação',
      }}
      // Impede que o clique no seletor abra/feche o acordeão em volta.
      onClick={(evento) => evento.stopPropagation()}
      sx={{
        fontSize: 12,
        color: 'text.secondary',
        '& .MuiSelect-select': { py: 0, pr: '18px !important' },
        '& .MuiSelect-icon': { fontSize: 16 },
      }}
      MenuProps={{ slotProps: { list: { dense: true } } }}
    >
      {CATEGORIAS.map((categoria) => (
        <MenuItem key={categoria} value={categoria} sx={{ fontSize: 13 }}>
          {categoria}
        </MenuItem>
      ))}
    </Select>
  );
}
