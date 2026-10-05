import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

/** Os becos sem saída previstos na seção 9.4. */
export type TipoErro =
  | 'nao-reconhecido'
  | 'sem-transacoes'
  | 'arquivo-invalido'
  | 'limite-atingido'
  | 'verificacao'
  | 'servico-indisponivel'
  | 'inesperado';

type Nivel = 'red' | 'amber';

const MENSAGENS: Record<
  TipoErro,
  { titulo: string; texto: string; icone: string; dica?: string; nivel: Nivel }
> = {
  'nao-reconhecido': {
    nivel: 'amber',
    icone: '?',
    titulo: 'Não reconhecemos esse PDF',
    texto:
      'Nenhum dos arquivos enviados foi reconhecido. Verifique se são faturas de um banco suportado (Nubank, C6 Bank, Itaú Pão de Açúcar ou Mercado Pago) no formato correto (PDF ou CSV).',
    dica: 'Dica: no app do banco, procure por "Fatura" → "Exportar em PDF".',
  },
  'sem-transacoes': {
    nivel: 'amber',
    icone: '∅',
    titulo: 'Não encontramos gastos nessa fatura',
    texto:
      'O arquivo foi lido, mas não achamos lançamentos. Pode ser uma fatura sem compras no período, ou um PDF só com o resumo, sem a lista de transações.',
    dica: 'Envie o PDF completo da fatura, com a lista de compras detalhada.',
  },
  'arquivo-invalido': {
    nivel: 'red',
    icone: '!',
    titulo: 'Esse arquivo não deu certo',
    texto:
      'O PDF parece corrompido, está protegido por senha ou é grande demais (máximo 10 MB). Envie o arquivo original da fatura, sem senha.',
  },
  'limite-atingido': {
    nivel: 'amber',
    icone: '…',
    titulo: 'Estamos com muita gente agora',
    texto:
      'Recebemos muitos acessos neste momento e demos uma pausa para não travar. Aguarde alguns instantes e tente de novo — seu arquivo continua só com você.',
  },
  verificacao: {
    nivel: 'amber',
    icone: '?',
    titulo: 'Não deu para confirmar que você é humano',
    texto:
      'A verificação de segurança que protege o serviço não passou desta vez. Isso costuma ser temporário — tente enviar a fatura de novo.',
  },
  'servico-indisponivel': {
    nivel: 'amber',
    icone: '!',
    titulo: 'Serviço temporariamente fora do ar',
    texto:
      'Não conseguimos conectar ao servidor de categorização. Verifique sua internet e tente novamente em alguns minutos.',
  },
  inesperado: {
    nivel: 'red',
    icone: '!',
    titulo: 'Algo deu errado',
    texto: 'Não foi possível concluir a análise. Nada foi salvo. Tente novamente.',
  },
};

/**
 * Tela de erro / vazio (seção 9.4). Objetivo: nunca deixar a pessoa sem saída.
 */
export function TelaErro({
  tipo = 'inesperado',
  onTentarNovamente,
}: {
  tipo?: TipoErro;
  onTentarNovamente: () => void;
}) {
  const { titulo, texto, icone, dica, nivel } = MENSAGENS[tipo];
  const isRed = nivel === 'red';
  const iconBg = isRed ? '#FBECE9' : '#FDF6E7';
  const iconColor = isRed ? '#C0442B' : '#B7791F';

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 6, md: 10 }, alignSelf: 'center', width: '100%' }}>
      <Paper role="alert" sx={{ p: { xs: '32px 22px', md: '40px 36px' }, textAlign: 'center' }}>
        <Stack spacing={0} sx={{ alignItems: 'center' }}>
          <Box
            sx={{
              width: 62,
              height: 62,
              borderRadius: '16px',
              mb: 2.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 28,
              fontWeight: 800,
              bgcolor: iconBg,
              color: iconColor,
            }}
          >
            {icone}
          </Box>

          <Typography variant="h3" component="h1" sx={{ fontWeight: 800, fontSize: '1.25rem', mb: 1.5 }}>
            {titulo}
          </Typography>

          <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.55 }}>
            {texto}
          </Typography>

          {dica && (
            <Box
              sx={{
                mt: 2,
                bgcolor: '#F7FAF9',
                border: '1px solid #E7EEEC',
                borderRadius: '10px',
                px: 1.75,
                py: 1.5,
                textAlign: 'left',
                width: '100%',
              }}
            >
              <Typography variant="body2" sx={{ color: '#4B6560', lineHeight: 1.5 }}>
                {dica}
              </Typography>
            </Box>
          )}

          <Button
            variant="contained"
            size="large"
            onClick={onTentarNovamente}
            sx={{ mt: 3, width: '100%' }}
          >
            Tentar outro arquivo
          </Button>

          <Box sx={{ mt: 2.5, display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
            <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'secondary.main', flexShrink: 0 }} />
            <Typography variant="caption" sx={{ fontWeight: 500 }}>
              Seu arquivo não foi enviado nem guardado.
            </Typography>
          </Box>
        </Stack>
      </Paper>
    </Container>
  );
}
