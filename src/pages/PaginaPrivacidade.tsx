import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { SeloPrivacidade } from '../components/SeloPrivacidade';
import { EMAIL_CONTATO } from '../constants';

const SECOES: { titulo: string; paragrafos: string[] }[] = [
  {
    titulo: 'O seu PDF não sai do seu computador',
    paragrafos: [
      'Quando você escolhe a fatura, o arquivo é aberto e lido pelo próprio navegador, na sua máquina. Ele não é enviado para lugar nenhum, não é copiado para um servidor e não fica guardado em disco em nenhum lugar que não seja o seu.',
      'Isso significa que, mesmo se quiséssemos, não teríamos como recuperar a sua fatura depois — ela nunca chegou até nós.',
    ],
  },
  {
    titulo: 'O que é enviado, e por quê',
    paragrafos: [
      'Para separar seus gastos por categoria, enviamos apenas as descrições das transações — coisas como "PADARIA CENTRAL". Os valores, as datas e os parcelamentos ficam no seu navegador e nunca saem dele: para saber que "PADARIA CENTRAL" é alimentação, não é preciso saber quanto você gastou. Antes de enviar, ainda removemos do texto o que for identificação óbvia, como nome do titular, número do cartão e CPF.',
      'Esse texto é usado só para gerar a resposta daquele momento. Ele não é gravado em banco de dados, não alimenta treinamento de nenhum modelo e não é registrado em log.',
    ],
  },
  {
    titulo: 'Uma verificação de segurança, e o que ela envia',
    paragrafos: [
      'Para o serviço se manter gratuito, ele precisa se proteger de robôs que fariam milhares de análises automáticas e estourariam o custo. Para isso usamos o Turnstile, da Cloudflare — uma verificação que, na maioria das vezes, é invisível para você.',
      'Sendo transparente: essa verificação é a única parte do processo que conversa com um servidor de terceiro. Ela carrega um pequeno script da Cloudflare e envia um código anti-robô — nunca o conteúdo da sua fatura. É a única exceção à regra de que nada sai do seu navegador.',
    ],
  },
  {
    titulo: 'A conta é opcional',
    paragrafos: [
      'Para analisar uma fatura você não precisa de cadastro, e o relatório existe só enquanto a aba estiver aberta. Fechou, acabou. A exportação em PDF e Excel serve para você guardar o resultado onde quiser.',
      'Se quiser acompanhar seus gastos mês a mês, você pode entrar com a sua conta Google. Aí, e só aí, passamos a guardar dados, e somente os que você mandar salvar.',
    ],
  },
  {
    titulo: 'O que guardamos se você criar uma conta',
    paragrafos: [
      'Do Google, recebemos o seu nome e o seu e-mail, para identificar a sua conta. Não recebemos a sua senha do Google. Para manter você conectado, usamos um cookie de sessão, necessário para o login funcionar.',
      'Quando você clica em "Salvar no histórico", guardamos as transações daquele mês: descrição, valor, data, categoria e parcelas, além dos ganhos que você informou, dos bancos que marcou como pagos, dos nomes que você escreveu para cobrar gastos de outras pessoas e de quem já pagou. Quando você cadastra uma despesa fixa, guardamos a descrição, o valor, a categoria e o período, além dos meses em que você a marcou como paga. Quando você define uma meta de gasto por categoria, guardamos a categoria, o valor e o mês a partir do qual ela vale. Nunca guardamos o arquivo PDF ou CSV da fatura, nem o texto bruto dele.',
      'Esses dados ficam em um banco de dados da Cloudflare, ligados somente à sua conta. Só você os vê. Não vendemos nem compartilhamos esses dados com ninguém.',
    ],
  },
  {
    titulo: 'A Visão futura',
    paragrafos: [
      'Quando você inicia um planejamento na Visão futura, guardamos uma cópia do último mês salvo como referência e uma versão editável para o próximo mês. Os ajustes de gastos e renda são salvos automaticamente na sua conta, para você retomar depois. Mantemos um único planejamento por pessoa; substituir a cópia pede confirmação.',
      'O planejamento não altera as faturas reais nem as regras de despesas fixas. Sua criação e edição não usam IA. Os dados do planejamento também entram em "Baixar meus dados" e são removidos ao excluir sua conta.',
    ],
  },
  {
    titulo: 'O resumo do mês escrito por IA',
    paragrafos: [
      'Ao salvar um mês, escrevemos um resumo de três ou quatro frases sobre ele. Para isso, e só para isso, enviamos à IA números somados do mês: o total, o total de cada categoria, quanto cada categoria variou em relação ao mês salvo anterior, os ganhos que você informou, quanto está em parcelas e quantos gastos o mês teve.',
      'Nesse envio não vão descrições, nomes de lojas, bancos nem os nomes que você escreveu para cobrar outras pessoas. O resumo fica guardado no seu histórico, junto do mês, e entra em "Baixar meus dados". Se a IA falhar, o mês é salvo do mesmo jeito e você pode pedir o resumo depois. Há um limite de gerações por dia.',
    ],
  },
  {
    titulo: 'Seus direitos: baixar e excluir',
    paragrafos: [
      'Pelo menu da sua conta, no canto superior direito, você pode baixar tudo o que guardamos sobre você em um arquivo, usando "Baixar meus dados".',
      'Também pode apagar a conta com "Excluir minha conta". A exclusão remove de uma vez as faturas salvas (com os resumos), as despesas fixas, as metas por categoria e o seu login, sem como desfazer. Você também pode apagar apenas um mês, na tela de histórico, ou uma despesa fixa, na tela de despesas fixas.',
    ],
  },
  {
    titulo: 'Não conectamos ao seu banco',
    paragrafos: [
      'Não usamos Open Finance nem qualquer integração bancária. Não pedimos autorização de acesso à sua conta e não temos como ver nada além do PDF que você escolheu abrir.',
    ],
  },
];

/**
 * Página estática "Como funciona / Privacidade" (seção 9.5).
 * Serve a dois propósitos: construir confiança e ser conteúdo indexável.
 * Por isso tem URL própria (`/privacidade.html`) em vez de ser um estado da
 * aplicação principal.
 */
export function PaginaPrivacidade() {
  return (
    <Container maxWidth="md" sx={{ py: { xs: 4, md: 8 } }}>
      <Stack spacing={4}>
        <Stack spacing={2}>
          <Typography variant="h1" sx={{ fontSize: { xs: '2rem', md: '2.75rem' } }}>
            Como funciona e o que acontece com os seus dados
          </Typography>
          <Typography
            variant="h6"
            component="p"
            color="text.secondary"
            sx={{ fontWeight: 400 }}
          >
            Resposta curta: o seu arquivo é lido dentro do seu navegador e não é enviado.
            Só guardamos algo se você criar uma conta e pedir para salvar. A resposta
            longa está abaixo.
          </Typography>
          <div>
            <SeloPrivacidade />
          </div>
        </Stack>

        <Divider />

        {SECOES.map(({ titulo, paragrafos }) => (
          <Stack key={titulo} spacing={1.5} component="section">
            <Typography variant="h3" component="h2">
              {titulo}
            </Typography>
            {paragrafos.map((paragrafo) => (
              <Typography key={paragrafo} variant="body1" color="text.secondary">
                {paragrafo}
              </Typography>
            ))}
          </Stack>
        ))}

        {EMAIL_CONTATO && (
          <Stack spacing={1.5} component="section">
            <Typography variant="h3" component="h2">
              Fale com a gente sobre os seus dados
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Para pedir acesso, correção ou exclusão de dados, ou tirar qualquer dúvida
              de privacidade, escreva para{' '}
              <a href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a>.
            </Typography>
          </Stack>
        )}

        <Divider />

        <div>
          <Button variant="contained" size="large" href="/">
            Analisar minha fatura
          </Button>
        </div>
      </Stack>
    </Container>
  );
}
