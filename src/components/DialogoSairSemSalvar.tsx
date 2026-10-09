import { useRef } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';

import { irParaSalvar } from '../lib/irParaSalvar';

/**
 * Confirmação ao sair do relatório com alterações que não foram para o
 * histórico. "Continuar editando" é o caminho padrão: fecha e leva ao botão de salvar.
 */
export function DialogoSairSemSalvar({
  aberto,
  onContinuar,
  onSair,
  tipo = 'relatorio',
}: {
  aberto: boolean;
  onContinuar: () => void;
  onSair: () => void;
  tipo?: 'relatorio' | 'planejamento';
}) {
  // Ao continuar editando, o foco vai para o "Salvar no histórico" (e não volta ao
  // botão que abriu o diálogo) só depois que ele termina de fechar.
  const levarAoSalvar = useRef(false);
  function continuar() {
    levarAoSalvar.current = true;
    onContinuar();
  }

  return (
    <Dialog
      open={aberto}
      onClose={continuar}
      fullWidth
      maxWidth="xs"
      disableRestoreFocus
      slotProps={{
        transition: {
          onExited: () => {
            if (levarAoSalvar.current && tipo === 'relatorio') irParaSalvar();
            if (levarAoSalvar.current && tipo === 'planejamento') {
              const titulo = document.querySelector<HTMLElement>(
                '[data-visao-futura] h2'
              );
              if (titulo) {
                titulo.tabIndex = -1;
                titulo.focus({ preventScroll: true });
              }
            }
            levarAoSalvar.current = false;
          },
        },
      }}
    >
      <DialogTitle>Sair sem salvar?</DialogTitle>
      <DialogContent>
        <Typography>
          {tipo === 'planejamento'
            ? 'Seu planejamento tem alterações que ainda não foram salvas. Aguarde o salvamento ou tente novamente antes de sair. Se sair agora, as alterações pendentes podem se perder.'
            : 'Você mudou este relatório e ainda não salvou no histórico. Se sair agora, as alterações se perdem.'}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button color="error" onClick={onSair}>
          Sair sem salvar
        </Button>
        <Button variant="contained" onClick={continuar} autoFocus>
          Continuar editando
        </Button>
      </DialogActions>
    </Dialog>
  );
}
