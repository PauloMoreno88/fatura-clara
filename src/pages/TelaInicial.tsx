import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { AreaDeUpload } from '../components/AreaDeUpload';
import { ExtratoExemplo } from '../components/ExtratoExemplo';
import { entrarComGoogle } from '../lib/authCliente';
import { BANCOS_SUPORTADOS } from '../lib/bancos';
import { cores, dinheiro } from '../theme/theme';

const PASSOS = [
  {
    titulo: 'Você envia o PDF ou CSV',
    texto:
      'Arraste ou selecione a fatura do cartão. O arquivo é aberto no seu aparelho, como quando você abre um documento no próprio computador. Não sabe onde baixar? No aplicativo do banco, abra a fatura do cartão e procure a opção de baixar ou exportar.',
  },
  {
    titulo: 'Lemos os gastos aqui mesmo',
    texto:
      'O navegador identifica cada lançamento e agrupa por categoria: delivery, transporte, mercado, assinaturas.',
  },
  {
    titulo: 'Você vê e exporta',
    texto:
      'Em segundos aparece seu maior gasto e o gráfico por categoria. Exporte em PDF ou Excel se quiser. Se você não salvar, tudo some ao fechar a aba.',
  },
];

const BENEFICIOS_DA_CONTA = [
  {
    titulo: 'Histórico dos seus meses',
    texto: 'Salve o relatório de cada fatura e abra quando quiser, sem precisar enviar o arquivo de novo.',
  },
  {
    titulo: 'Comparação entre meses',
    texto: 'Veja o que subiu e o que caiu de um mês para o outro, categoria por categoria.',
  },
  {
    titulo: 'Despesas fixas',
    texto: 'Cadastre aluguel, condomínio e contas que se repetem. Elas entram sozinhas em cada mês.',
  },
];

export function TelaInicial({
  onArquivosEscolhidos,
}: {
  onArquivosEscolhidos: (arquivos: File[]) => void;
}) {
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 4, md: 8 } }}>
      <Stack spacing={{ xs: 7, md: 12 }}>
        {/* --- Hero: promessa + envio, ao lado do extrato ---------------- */}
        <Grid container spacing={{ xs: 5, md: 8 }} sx={{ alignItems: 'center' }}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Typography
              variant="h1"
              sx={{
                fontSize: { xs: '2.1rem', sm: '2.75rem', md: '3.4rem' },
                mb: 2.5,
                textWrap: 'balance',
              }}
            >
              Você olha a fatura e não sabe qual foi seu maior gasto?
            </Typography>

            <Typography
              sx={{ fontSize: { xs: 17, md: 19 }, color: 'text.secondary', lineHeight: 1.5, mb: 4, maxWidth: 560 }}
            >
              Em segundos, o Fatura Clara mostra para onde foi o seu dinheiro, por categoria.
              Sem conectar seu banco e sem precisar de conta.
            </Typography>

            <Typography sx={{ fontWeight: 650, mb: 1.25 }}>Experimente agora, sem criar conta</Typography>
            <AreaDeUpload onArquivosEscolhidos={onArquivosEscolhidos} />

            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              O arquivo é lido no seu navegador e nunca é enviado.
            </Typography>
          </Grid>

          <Grid size={{ xs: 12, md: 5 }}>
            <ExtratoExemplo />
          </Grid>
        </Grid>

        {/* --- Bancos suportados ----------------------------------------- */}
        <Box
          sx={{
            borderTop: `1px solid ${cores.linha}`,
            borderBottom: `1px solid ${cores.linha}`,
            py: 2.5,
          }}
        >
          <Typography sx={{ fontSize: 15, lineHeight: 1.7 }}>
            Funciona com faturas do{' '}
            {BANCOS_SUPORTADOS.map((b, i) => (
              <span key={b.nome}>
                {i > 0 && (i === BANCOS_SUPORTADOS.length - 1 ? ' e ' : ', ')}
                <strong>{b.nome}</strong>{' '}
                <Box component="span" sx={{ color: 'text.secondary' }}>
                  ({b.formatos.join(' e ')})
                </Box>
              </span>
            ))}
            .{' '}
            <Box component="span" sx={{ color: 'text.secondary' }}>
              Tem outro banco? Adicione os valores manualmente no relatório.
            </Box>
          </Typography>
        </Box>

        {/* --- Como funciona: uma sequência de verdade, então numerada ---- */}
        <Grid container spacing={{ xs: 3, md: 8 }}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Typography variant="h2" sx={{ fontSize: { xs: '1.6rem', md: '2rem' } }}>
              Como funciona
            </Typography>
          </Grid>
          <Grid size={{ xs: 12, md: 8 }}>
            <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {PASSOS.map(({ titulo, texto }, i) => (
                <Box
                  component="li"
                  key={titulo}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: '44px 1fr',
                    columnGap: 2,
                    py: 2.5,
                    borderTop: i === 0 ? 'none' : `1px solid ${cores.linha}`,
                    '&:first-of-type': { pt: 0 },
                  }}
                >
                  <Typography sx={{ ...dinheiro, color: 'primary.main', fontSize: 22, lineHeight: 1.2 }}>
                    {i + 1}
                  </Typography>
                  <Box>
                    <Typography sx={{ fontWeight: 650, fontSize: 18, mb: 0.5 }}>{titulo}</Typography>
                    <Typography color="text.secondary" sx={{ lineHeight: 1.6, maxWidth: 560 }}>
                      {texto}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          </Grid>
        </Grid>

        {/* --- O que a conta acrescenta (opcional) ------------------------- */}
        <Grid container spacing={{ xs: 3, md: 8 }}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Typography variant="h2" sx={{ fontSize: { xs: '1.6rem', md: '2rem' }, mb: 1.5 }}>
              Com uma conta, você vai além
            </Typography>
            <Typography color="text.secondary" sx={{ lineHeight: 1.6, mb: 2.5 }}>
              É opcional. Você continua podendo analisar faturas sem conta, e a conta usa o seu
              login do Google.
            </Typography>
            <Button variant="outlined" onClick={() => void entrarComGoogle()}>
              Entrar com Google
            </Button>
          </Grid>
          <Grid size={{ xs: 12, md: 8 }}>
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {BENEFICIOS_DA_CONTA.map(({ titulo, texto }, i) => (
                <Box
                  component="li"
                  key={titulo}
                  sx={{ py: 2.5, borderTop: i === 0 ? 'none' : `1px solid ${cores.linha}`, '&:first-of-type': { pt: 0 } }}
                >
                  <Typography sx={{ fontWeight: 650, fontSize: 18, mb: 0.5 }}>{titulo}</Typography>
                  <Typography color="text.secondary" sx={{ lineHeight: 1.6, maxWidth: 560 }}>
                    {texto}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Grid>
        </Grid>

        {/* --- Privacidade: dito com precisão ----------------------------- */}
        <Box
          sx={{
            bgcolor: cores.tinta,
            color: '#fff',
            borderRadius: '14px',
            p: { xs: 3, md: 5 },
          }}
        >
          <Typography variant="h3" sx={{ fontSize: { xs: '1.4rem', md: '1.75rem' }, mb: 1.5 }}>
            Seu arquivo fica com você
          </Typography>
          <Typography sx={{ lineHeight: 1.65, maxWidth: 640, opacity: 0.88 }}>
            O PDF é lido no seu navegador e não sai de lá. Para categorizar as compras, só os
            nomes dos estabelecimentos vão ao servidor, sem valores e sem datas. Nada fica
            guardado, a menos que você entre com o Google e escolha salvar o relatório no
            histórico.
          </Typography>
        </Box>
      </Stack>
    </Container>
  );
}
