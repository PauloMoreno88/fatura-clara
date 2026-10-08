import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';

/**
 * Resumo do mês em texto, como uma nota no pé da fatura: sem caixa colorida, só o texto, um
 * título discreto e, se faltar o resumo (ou a IA tiver falhado), o botão "Gerar resumo".
 * Usado no topo da aba Resumo do relatório e no histórico.
 */
export function BlocoDoResumo({
  texto,
  gerando,
  erro,
  onGerar,
}: {
  texto?: string;
  gerando: boolean;
  erro: string;
  onGerar: () => void;
}) {
  return (
    <Box component="section" aria-label="Resumo do mês" aria-busy={gerando}>
      <Typography sx={{ fontSize: 13, fontWeight: 600, color: 'text.secondary', mb: 0.75 }}>
        Resumo do mês
      </Typography>

      {texto && (
        <Typography sx={{ fontSize: 15.5, lineHeight: 1.65, maxWidth: '68ch' }}>{texto}</Typography>
      )}
      {!texto && gerando && (
        <Typography variant="body2" color="text.secondary">
          Escrevendo o resumo…
        </Typography>
      )}

      {erro && (
        <Alert severity="warning" sx={{ mt: 1, maxWidth: '68ch' }}>
          {erro}
        </Alert>
      )}

      {(!texto || erro) && !gerando && (
        <Button variant="outlined" size="small" sx={{ mt: 1.25 }} onClick={onGerar}>
          Gerar resumo
        </Button>
      )}
    </Box>
  );
}
