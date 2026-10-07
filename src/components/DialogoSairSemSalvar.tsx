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
}: {
  aberto: boolean;
  onContinuar: () => void;
  onSair: () => void;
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
            if (levarAoSalvar.current) irParaSalvar();
            levarAoSalvar.current = false;
          },
        },
      }}
    >
      <DialogTitle>Sair sem salvar?</DialogTitle>
      <DialogContent>
        <Typography>
          Você mudou este relatório e ainda não salvou no histórico. Se sair agora, as alterações
          se perdem.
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
