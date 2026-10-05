import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import { APP_NOME } from '../constants';

/**
 * Marca do produto: o ícone (`public/icone.png`) ao lado do nome em texto.
 *
 * O nome é texto (e não uma imagem) de propósito: trocar `APP_NOME` em
 * `constants.ts` já atualiza o cabeçalho, sem precisar refazer arte. Quando
 * houver um logo definitivo, é este componente que muda.
 */
export function Marca({ altura = 30 }: { altura?: number }) {
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
      <Box
        component="img"
        src="/icone.png"
        alt=""
        width={altura}
        height={altura}
        sx={{ display: 'block', height: altura, width: 'auto' }}
      />
      <Typography
        component="span"
        sx={{
          fontSize: Math.round(altura * 0.75),
          fontWeight: 700,
          letterSpacing: '-0.03em',
          lineHeight: 1,
          color: 'text.primary',
        }}
      >
        {APP_NOME}
      </Typography>
    </Box>
  );
}
