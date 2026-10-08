import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';

/**
 * Pergunta, depois de salvar de novo um mês que já tinha resumo, se a pessoa quer gerar outro.
 * "Não" é o caminho padrão: o resumo antigo continua valendo.
 */
export function DialogoNovoResumo({
  aberto,
  onGerar,
  onManter,
}: {
  aberto: boolean;
  onGerar: () => void;
  onManter: () => void;
}) {
  return (
    <Dialog open={aberto} onClose={onManter} fullWidth maxWidth="xs">
      <DialogTitle>Gerar um novo resumo?</DialogTitle>
      <DialogContent>
        <Typography>
          Este mês já tinha um resumo. Se você gerar outro, ele substitui o anterior com os números
          atuais.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onGerar}>Sim, gerar</Button>
        <Button variant="contained" onClick={onManter} autoFocus>
          Não, manter
        </Button>
      </DialogActions>
    </Dialog>
  );
}
