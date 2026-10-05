import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import Chip from '@mui/material/Chip';

/**
 * Selo de confiança. Aparece em vários pontos do fluxo porque é o principal
 * diferencial do produto — a pessoa precisa lembrar disso o tempo todo.
 */
export function SeloPrivacidade({ texto }: { texto?: string }) {
  return (
    <Chip
      icon={<LockOutlinedIcon />}
      label={texto ?? 'Lido no seu navegador. O arquivo nunca é enviado.'}
      variant="outlined"
      sx={{
        borderColor: 'secondary.main',
        color: 'secondary.dark',
        bgcolor: 'secondary.light',
        fontWeight: 500,
        '& .MuiChip-icon': { color: 'secondary.main' },
      }}
    />
  );
}
