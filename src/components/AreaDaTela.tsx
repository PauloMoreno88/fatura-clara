import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

/**
 * Estrutura comum das telas da área logada (Histórico, Comparação, Despesas
 * fixas): título, descrição e ações no alto, e o conteúdo logo abaixo.
 *
 * Usa o mesmo contêiner do Painel, para todas as telas começarem na mesma borda
 * esquerda, e limita só a largura do conteúdo (listas muito largas separam o
 * nome do valor), sem centralizar.
 */
export function AreaDaTela({
  titulo,
  descricao,
  acoes,
  larguraMaxima = 960,
  children,
}: {
  titulo: string;
  descricao?: string;
  /** Botões à direita do título. */
  acoes?: ReactNode;
  larguraMaxima?: number;
  children: ReactNode;
}) {
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 4 }, width: '100%' }}>
      <Box sx={{ maxWidth: larguraMaxima }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 2, mb: descricao ? 0.5 : 3, minHeight: 40 }}>
          <Typography variant="h1" component="h1" sx={{ fontSize: { xs: 26, md: 32 }, flex: 1 }}>
            {titulo}
          </Typography>
          {acoes}
        </Stack>
        {descricao && (
          <Typography color="text.secondary" sx={{ mb: 3, maxWidth: 620 }}>
            {descricao}
          </Typography>
        )}
        {children}
      </Box>
    </Container>
  );
}
