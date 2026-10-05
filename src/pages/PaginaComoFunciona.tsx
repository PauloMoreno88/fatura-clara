import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';

import { cores, dinheiro } from '../theme/theme';

const PASSOS = [
  {
    titulo: 'Você envia o PDF ou CSV',
    texto:
      'Arraste ou selecione a fatura do cartão. O arquivo é aberto localmente, como quando você abre um documento no seu próprio computador.',
  },
  {
    titulo: 'Lemos os gastos no seu aparelho',
    texto:
      'O próprio navegador identifica cada lançamento e agrupa por categoria: delivery, transporte, supermercado, assinaturas e assim por diante. O arquivo não sai do seu aparelho nesse processo.',
  },
  {
    titulo: 'Você vê e exporta',
    texto:
      'Em segundos aparece seu maior gasto, o gráfico por categoria e a lista detalhada. Se quiser, exporte em PDF ou Excel. Se você não salvar no histórico, tudo desaparece ao fechar a aba.',
  },
];

const TRATAMENTO = [
  {
    titulo: 'Lido no navegador',
    texto: 'O arquivo é processado localmente. Ele nunca é transferido para um servidor nosso.',
  },
  {
    titulo: 'Conta é opcional',
    texto:
      'Para analisar uma fatura você não precisa de conta. Só entra, com o Google, quem quer guardar histórico.',
  },
  {
    titulo: 'Sem conectar o banco',
    texto: 'Nada de Open Finance nem acesso à sua conta. Só o arquivo que você escolher enviar.',
  },
  {
    titulo: 'Fechou, sumiu',
    texto:
      'Se você não salvar, ao fechar a aba o relatório e os dados da fatura desaparecem do aparelho.',
  },
];

const FAQ = [
  {
    pergunta: 'É realmente grátis?',
    resposta: 'Sim. O site se mantém com anúncios discretos e nunca cobra pelo relatório.',
  },
  {
    pergunta: 'Quais arquivos posso enviar?',
    resposta:
      'Faturas do Nubank, C6 Bank, Itaú Pão de Açúcar e Mercado Pago, nos formatos PDF ou CSV. Estamos ampliando para outros bancos.',
  },
  {
    pergunta: 'Vocês guardam meu histórico?',
    resposta:
      'Só se você pedir. Entrando com o Google, você pode salvar o relatório de cada mês e comparar a evolução. Guardamos as transações (descrição, valor, data e categoria), nunca o arquivo. Dá para baixar tudo ou excluir a conta quando quiser.',
  },
];

export function PaginaComoFunciona() {
  return (
    <Container maxWidth="md" sx={{ pb: { xs: 6, md: 10 } }}>
      {/* --- Abertura ---------------------------------------------------- */}
      <Box sx={{ pt: { xs: 4, md: 7 } }}>
        <Typography variant="h1" sx={{ fontSize: { xs: '2rem', md: '2.75rem' }, mb: 2, textWrap: 'balance' }}>
          Como funciona e o que fica guardado
        </Typography>
        <Typography sx={{ fontSize: { xs: 17, md: 19 }, color: 'text.secondary', lineHeight: 1.55, maxWidth: 660 }}>
          O Fatura Clara transforma o arquivo da sua fatura em um relatório visual de gastos.
          Tudo acontece dentro do seu navegador: o arquivo não é enviado para nenhum servidor e
          você não precisa de conta. Só guardamos algo se você entrar e pedir para salvar um
          relatório.
        </Typography>
      </Box>

      {/* --- Em três passos: uma sequência de verdade, então numerada ----- */}
      <Grid container spacing={{ xs: 3, md: 8 }} sx={{ mt: { xs: 6, md: 9 } }}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Typography variant="h2" sx={{ fontSize: { xs: '1.6rem', md: '2rem' } }}>
            Em três passos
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

      {/* --- Como tratamos os dados -------------------------------------- */}
      <Box
        sx={{
          mt: { xs: 7, md: 10 },
          bgcolor: cores.tinta,
          color: '#fff',
          borderRadius: '14px',
          p: { xs: 3, md: 5 },
        }}
      >
        <Typography variant="h2" sx={{ fontSize: { xs: '1.5rem', md: '1.9rem' }, mb: 1 }}>
          Como tratamos os seus dados
        </Typography>
        <Typography sx={{ opacity: 0.8, maxWidth: 520, mb: 3.5, lineHeight: 1.6 }}>
          Privacidade não é um recurso extra aqui. É o jeito como o produto foi construído.
        </Typography>
        <Box
          component="ul"
          sx={{
            listStyle: 'none',
            m: 0,
            p: 0,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
            columnGap: 5,
          }}
        >
          {TRATAMENTO.map(({ titulo, texto }) => (
            <Box
              component="li"
              key={titulo}
              sx={{ py: 2, borderTop: '1px solid rgba(255,255,255,.18)' }}
            >
              <Typography sx={{ fontWeight: 650, mb: 0.5 }}>{titulo}</Typography>
              <Typography sx={{ opacity: 0.82, lineHeight: 1.6, fontSize: 15 }}>{texto}</Typography>
            </Box>
          ))}
        </Box>
        <Button
          href="/privacidade.html"
          sx={{ mt: 2, color: '#fff', textDecoration: 'underline', ml: -1, '&:hover': { textDecoration: 'underline' } }}
        >
          Ler a política de privacidade completa
        </Button>
      </Box>

      {/* --- Perguntas frequentes ---------------------------------------- */}
      <Grid container spacing={{ xs: 3, md: 8 }} sx={{ mt: { xs: 7, md: 10 } }}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Typography variant="h2" sx={{ fontSize: { xs: '1.6rem', md: '2rem' } }}>
            Perguntas frequentes
          </Typography>
        </Grid>
        <Grid size={{ xs: 12, md: 8 }}>
          <Box component="dl" sx={{ m: 0 }}>
            {FAQ.map(({ pergunta, resposta }, i) => (
              <Box
                key={pergunta}
                sx={{ py: 2.5, borderTop: i === 0 ? 'none' : `1px solid ${cores.linha}`, '&:first-of-type': { pt: 0 } }}
              >
                <Typography component="dt" sx={{ fontWeight: 650, fontSize: 18, mb: 0.5 }}>
                  {pergunta}
                </Typography>
                <Typography component="dd" color="text.secondary" sx={{ m: 0, lineHeight: 1.6, maxWidth: 560 }}>
                  {resposta}
                </Typography>
              </Box>
            ))}
          </Box>
        </Grid>
      </Grid>

      {/* --- Convite final ----------------------------------------------- */}
      <Box
        sx={{
          mt: { xs: 7, md: 10 },
          pt: 4,
          borderTop: `1px solid ${cores.linha}`,
          display: 'flex',
          alignItems: 'center',
          gap: 3,
          flexWrap: 'wrap',
        }}
      >
        <Box sx={{ flex: 1, minWidth: 240 }}>
          <Typography sx={{ fontWeight: 650, fontSize: 20 }}>Pronto para ver seus gastos?</Typography>
          <Typography color="text.secondary">Leva alguns segundos e não precisa de cadastro.</Typography>
        </Box>
        <Button variant="contained" size="large" href="/">
          Enviar minha fatura
        </Button>
      </Box>
    </Container>
  );
}
