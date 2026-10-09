import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { FalhaNoHistorico, salvarFatura } from '../lib/historico';
import { entrarComGoogle, useSession } from '../lib/authCliente';
import { ID_BOTAO_SALVAR } from '../lib/irParaSalvar';
import { DialogoNovoResumo } from './DialogoNovoResumo';
import { cores } from '../theme/theme';
import type { ResumoMensal } from '../lib/useResumoMensal';
import type { Relatorio } from '../types';

type Estado = 'parado' | 'salvando' | 'salvo' | 'erro';

/**
 * Convite/ação para guardar o relatório no histórico. Só aparece na tela de
 * relatório; some na impressão. Sem login, vira um convite para entrar.
 */
export function SalvarNoHistorico({
  relatorio,
  mes,
  seletorNoResumo,
  pendente,
  resumo,
  onSalvo,
}: {
  relatorio: Relatorio;
  /** Mês escolhido no resumo quando a fatura não traz o mês (ver `localDoSeletorDeMes`). */
  mes: string;
  /** O seletor de mês está no resumo da tela: aqui só reaproveitamos a escolha. */
  seletorNoResumo: boolean;
  /** Há alterações que ainda não foram para o histórico. */
  pendente: boolean;
  /** Resumo em texto do mês: gerado depois de salvar, sem nunca atrapalhar o salvamento. */
  resumo: ResumoMensal;
  /** Chamado com o relatório exatamente como foi salvo. */
  onSalvo: (salvo: Relatorio) => void;
}) {
  const { data: sessao, isPending } = useSession();
  const [estado, setEstado] = useState<Estado>('parado');
  const [mensagemErro, setMensagemErro] = useState('');
  const [confirmacao, setConfirmacao] = useState(0);
  const mesEscolhido = relatorio.competencia ?? mes;

  if (isPending) return null;

  async function salvar() {
    setEstado('salvando');
    const enviado = relatorio;
    try {
      const resumoAnterior = await salvarFatura(enviado, mesEscolhido);
      setEstado('salvo');
      setConfirmacao((atual) => atual + 1);
      onSalvo(enviado);
      // O mês já está salvo: a IA pode falhar à vontade, o botão "Gerar resumo" aparece no lugar.
      resumo.aoSalvar(mesEscolhido, resumoAnterior);
    } catch (erro) {
      const motivo = erro instanceof FalhaNoHistorico ? erro.motivo : 'indisponivel';
      setMensagemErro(
        motivo === 'nao-autenticado'
          ? 'Sua sessão expirou. Entre novamente para salvar.'
          : motivo === 'rede'
            ? 'Sem conexão. Tente de novo.'
            : 'Não foi possível salvar agora. Tente de novo.'
      );
      setEstado('erro');
    }
  }

  return (
    <Paper
      sx={{
        p: { xs: '16px 20px', md: '16px 24px' },
        mb: 3,
        // Filete da marca na lateral: avisa que é uma ação do produto, não um dado.
        borderLeft: `4px solid ${cores.marca}`,
        '@media print': { display: 'none' },
      }}
    >
      {!sessao ? (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{ alignItems: { sm: 'center' } }}
        >
          <Typography variant="body2" sx={{ flex: 1 }}>
            Guarde este relatório e compare com outros meses. Entre com o Google; é
            opcional e o relatório funciona sem isso.
          </Typography>
          <Button variant="outlined" onClick={() => void entrarComGoogle()}>
            Entrar com Google
          </Button>
        </Stack>
      ) : (
        <Stack spacing={1.5}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ alignItems: { sm: 'center' } }}
          >
            <Typography variant="body2" sx={{ flex: 1 }}>
              Ao salvar, enviamos as transações (descrição, valor, data e categoria) ao
              seu histórico privado. O arquivo original da fatura nunca é enviado. Também
              escrevemos um resumo do mês com IA, a partir de totais por categoria, sem
              lojas nem nomes.
            </Typography>
            <Button
              id={ID_BOTAO_SALVAR}
              variant="contained"
              onClick={() => void salvar()}
              disabled={estado === 'salvando' || !/^\d{4}-\d{2}$/.test(mesEscolhido)}
            >
              {estado === 'salvando' ? 'Salvando…' : 'Salvar no histórico'}
            </Button>
          </Stack>
          {seletorNoResumo && !/^\d{4}-\d{2}$/.test(mesEscolhido) && (
            <Typography variant="body2" color="text.secondary">
              Escolha o mês de referência, no resumo acima, para poder salvar.
            </Typography>
          )}
          {pendente && estado !== 'salvando' && (
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              <Box component="span" sx={{ color: 'primary.dark' }}>
                Você tem alterações que ainda não estão no histórico.
              </Box>{' '}
              Salve antes de sair para não perdê-las.
            </Typography>
          )}
          {estado === 'salvo' && !pendente && (
            <Alert
              key={confirmacao}
              severity="success"
              role="status"
              className="confirmacao-salvo"
              icon={
                <span className="confirmacao-salvo__extrato" aria-hidden="true">
                  <span className="confirmacao-salvo__linhas" />
                  <span className="confirmacao-salvo__selo">
                    <svg viewBox="0 0 24 24" width="22" height="22">
                      <path
                        d="m5 12 4 4 10-10"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </span>
              }
            >
              <Typography component="span" sx={{ display: 'block', fontWeight: 700 }}>
                Salvo no histórico
              </Typography>
              Salvo em {mesEscolhido}. Salvar de novo o mesmo mês substitui o anterior.
            </Alert>
          )}
          {estado === 'erro' && <Alert severity="error">{mensagemErro}</Alert>}
          <DialogoNovoResumo
            aberto={resumo.estado.perguntando}
            onGerar={() => void resumo.gerar(mesEscolhido)}
            onManter={resumo.manter}
          />
        </Stack>
      )}
    </Paper>
  );
}
