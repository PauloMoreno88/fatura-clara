import { useState } from 'react';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';

import { entrarComGoogle, sair, useSession } from '../lib/authCliente';
import { baixarMeusDados, excluirConta } from '../lib/conta';
import { cores } from '../theme/theme';

interface Props {
  /** Itens de navegação do menu; quando a tela já tem navegação própria (barra lateral), omita-os. */
  onAbrirHistorico?: () => void;
  onAbrirFixas?: () => void;
  /** Botão em largura total, para a barra lateral. */
  larguraTotal?: boolean;
  onSair?: () => void;
}

/** Entrar, ou o menu da conta. Sem sessão, o app inteiro segue funcionando. */
export function BotaoConta({
  onAbrirHistorico,
  onAbrirFixas,
  larguraTotal = false,
  onSair,
}: Props) {
  const { data, isPending } = useSession();
  const [ancora, setAncora] = useState<HTMLElement | null>(null);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState('');

  if (isPending) return null;

  if (!data) {
    return (
      <Button size="small" variant="outlined" onClick={() => void entrarComGoogle()}>
        Entrar com Google
      </Button>
    );
  }

  const fechar = () => setAncora(null);
  const ir = (acao?: () => void) => () => {
    fechar();
    acao?.();
  };
  const primeiroNome = data.user.name.split(' ')[0] || 'Conta';

  async function confirmarExclusao() {
    setExcluindo(true);
    setErro('');
    try {
      await excluirConta();
      // A sessão já não existe no servidor; recarregar limpa o estado da tela.
      await sair().catch(() => undefined);
      window.location.assign('/');
    } catch {
      setErro(
        'Não foi possível excluir agora. Seus dados continuam como estavam. Tente de novo.'
      );
      setExcluindo(false);
    }
  }

  return (
    <>
      {larguraTotal ? (
        // Barra lateral: avatar, nome e e-mail, como em qualquer sistema.
        <Box
          component="button"
          type="button"
          onClick={(e: React.MouseEvent<HTMLElement>) => setAncora(e.currentTarget)}
          aria-haspopup="menu"
          aria-expanded={ancora !== null}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            width: '100%',
            p: 1,
            border: `1px solid ${cores.linha}`,
            borderRadius: '10px',
            bgcolor: 'transparent',
            cursor: 'pointer',
            textAlign: 'left',
            font: 'inherit',
            color: 'text.primary',
            transition: 'background-color 150ms',
            '&:hover': { bgcolor: cores.papel },
            '&:focus-visible': { outline: `2px solid ${cores.marca}`, outlineOffset: 2 },
          }}
        >
          <Box
            aria-hidden
            sx={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              bgcolor: 'primary.main',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              fontWeight: 700,
              fontSize: 15,
              flexShrink: 0,
            }}
          >
            {primeiroNome.charAt(0).toUpperCase()}
          </Box>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography noWrap sx={{ fontWeight: 600, fontSize: 14, lineHeight: 1.25 }}>
              {data.user.name}
            </Typography>
            <Typography
              noWrap
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', lineHeight: 1.25 }}
            >
              {data.user.email}
            </Typography>
          </Box>
          <ExpandMoreIcon
            fontSize="small"
            sx={{ color: 'text.secondary', flexShrink: 0 }}
          />
        </Box>
      ) : (
        <Button
          size="small"
          variant="outlined"
          endIcon={<ExpandMoreIcon />}
          onClick={(e) => setAncora(e.currentTarget)}
          aria-haspopup="menu"
          aria-expanded={ancora !== null}
          sx={{ maxWidth: 170 }}
        >
          <span
            style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {primeiroNome}
          </span>
        </Button>
      )}

      <Menu
        anchorEl={ancora}
        open={ancora !== null}
        onClose={fechar}
        // Na barra lateral o botão fica no pé da tela: o menu abre para cima.
        anchorOrigin={larguraTotal ? { vertical: 'top', horizontal: 'left' } : undefined}
        transformOrigin={
          larguraTotal ? { vertical: 'bottom', horizontal: 'left' } : undefined
        }
      >
        {onAbrirHistorico && (
          <MenuItem onClick={ir(onAbrirHistorico)}>Histórico</MenuItem>
        )}
        {onAbrirFixas && <MenuItem onClick={ir(onAbrirFixas)}>Despesas fixas</MenuItem>}
        {(onAbrirHistorico || onAbrirFixas) && <Divider />}
        <MenuItem
          onClick={ir(() => {
            void baixarMeusDados().catch(() =>
              setErro('Não foi possível baixar seus dados agora.')
            );
          })}
        >
          Baixar meus dados
        </MenuItem>
        <MenuItem
          onClick={ir(() => {
            setErro('');
            setConfirmandoExclusao(true);
          })}
          sx={{ color: 'error.main' }}
        >
          Excluir minha conta
        </MenuItem>
        <Divider />
        <MenuItem
          onClick={ir(() => {
            if (onSair) onSair();
            else void sair();
          })}
        >
          Sair
        </MenuItem>
      </Menu>

      <Dialog
        open={confirmandoExclusao}
        onClose={() => !excluindo && setConfirmandoExclusao(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Excluir sua conta?</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 1.5 }}>
            Vamos apagar de uma vez, sem como desfazer:
          </Typography>
          <Typography component="ul" sx={{ pl: 2.5, m: 0, mb: 1.5 }}>
            <li>todas as faturas que você salvou no histórico;</li>
            <li>as suas despesas fixas;</li>
            <li>a sua Visão futura e os ajustes do planejamento;</li>
            <li>o seu login (nome e e-mail).</li>
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Se quiser guardar uma cópia, cancele e use <strong>Baixar meus dados</strong>{' '}
            antes.
          </Typography>
          {erro && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {erro}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmandoExclusao(false)} disabled={excluindo}>
            Cancelar
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => void confirmarExclusao()}
            disabled={excluindo}
          >
            {excluindo ? 'Excluindo…' : 'Excluir tudo'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Erro do download aparece fora do diálogo. */}
      {erro && !confirmandoExclusao && (
        <Alert
          severity="error"
          onClose={() => setErro('')}
          sx={{
            position: 'fixed',
            bottom: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: (t) => t.zIndex.snackbar,
          }}
        >
          {erro}
        </Alert>
      )}
    </>
  );
}
