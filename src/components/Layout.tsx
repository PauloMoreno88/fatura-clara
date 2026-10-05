import type { ReactNode } from 'react';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';

import { BotaoConta } from './BotaoConta';
import { APP_NOME } from '../constants';
import { visualmenteOculto } from '../theme/a11y';

export function Layout({
  children,
  onAbrirHistorico,
  onAbrirFixas,
  onIrParaInicio,
}: {
  children: ReactNode;
  onAbrirHistorico?: () => void;
  onAbrirFixas?: () => void;
  /** Volta à tela inicial. Sem ela, a marca é um link comum para "/". */
  onIrParaInicio?: () => void;
}) {
  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <Link
        href="#conteudo"
        sx={{
          ...visualmenteOculto,
          '&:focus': {
            ...visualmenteOculto,
            position: 'fixed',
            top: 8,
            left: 8,
            width: 'auto',
            height: 'auto',
            clip: 'auto',
            p: 1.5,
            zIndex: (t) => t.zIndex.tooltip,
            bgcolor: 'background.paper',
            borderRadius: 1,
            boxShadow: 2,
          },
        }}
      >
        Pular para o conteúdo
      </Link>

      <AppBar
        position="static"
        color="transparent"
        elevation={0}
        sx={{
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
          height: 64,
          justifyContent: 'center',
          '@media print': { display: 'none' },
        }}
      >
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ gap: 1.5, minHeight: '64px !important' }}>
            {/* A marca é o caminho de volta ao início, como em qualquer site. */}
            <Link
              href="/"
              underline="none"
              color="inherit"
              aria-label={`${APP_NOME}: ir para o início`}
              onClick={(e) => {
                if (!onIrParaInicio) return; // páginas estáticas: o href leva à home
                e.preventDefault();
                onIrParaInicio();
              }}
              sx={{ display: 'flex', alignItems: 'center', borderRadius: 1 }}
            >
              {/* Logo definitivo (public/logo.png). O nome acessível vem do aria-label do link. */}
              <Box
                component="img"
                src="/logo.png"
                alt=""
                width={170}
                height={34}
                sx={{ display: 'block', height: { xs: 30, sm: 34 }, width: 'auto' }}
              />
            </Link>
            <Box sx={{ flexGrow: 1 }} />
            <Link
              href="/como-funciona.html"
              underline="hover"
              sx={{
                fontSize: 14,
                fontWeight: 600,
                color: 'text.secondary',
                // No celular não cabe junto da conta; o link continua no rodapé.
                display: { xs: 'none', sm: 'inline' },
              }}
            >
              Como funciona
            </Link>
            <BotaoConta onAbrirHistorico={onAbrirHistorico} onAbrirFixas={onAbrirFixas} />
          </Toolbar>
        </Container>
      </AppBar>

      <Box component="main" id="conteudo" sx={{ flexGrow: 1, display: 'flex' }}>
        {children}
      </Box>

      <Box
        component="footer"
        sx={{
          borderTop: '1px solid',
          borderColor: 'divider',
          py: 3,
          '@media print': { display: 'none' },
        }}
      >
        <Container maxWidth="lg">
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' }, flexWrap: 'wrap', gap: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.secondary' }}>
              {APP_NOME}
            </Typography>
            <Link href="/como-funciona.html" underline="hover" variant="body2" color="text.secondary">
              Como funciona
            </Link>
            <Link href="/privacidade.html" underline="hover" variant="body2" color="text.secondary">
              Privacidade
            </Link>
            <Box sx={{ flexGrow: 1 }} />
            <Typography variant="body2" color="text.secondary">
              Seu arquivo nunca sai do seu navegador.
            </Typography>
          </Stack>
          {/* Menção exigida pela Cloudflare ao usar o Turnstile de forma invisível. */}
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ mt: 1, display: 'block' }}
          >
            Protegido pelo Cloudflare Turnstile — aplicam-se a{' '}
            <Link
              href="https://www.cloudflare.com/privacypolicy/"
              target="_blank"
              rel="noopener"
              underline="hover"
            >
              Política de Privacidade
            </Link>{' '}
            e os{' '}
            <Link
              href="https://www.cloudflare.com/website-terms/"
              target="_blank"
              rel="noopener"
              underline="hover"
            >
              Termos
            </Link>{' '}
            da Cloudflare.
          </Typography>
        </Container>
      </Box>
    </Box>
  );
}
