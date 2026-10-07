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
import { cores } from '../theme/theme';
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
  onSalvo,
}: {
  relatorio: Relatorio;
  /** Mês escolhido no resumo quando a fatura não traz o mês (ver `localDoSeletorDeMes`). */
  mes: string;
  /** O seletor de mês está no resumo da tela: aqui só reaproveitamos a escolha. */
  seletorNoResumo: boolean;
  /** Há alterações que ainda não foram para o histórico. */
  pendente: boolean;
  /** Chamado com o relatório exatamente como foi salvo. */
  onSalvo: (salvo: Relatorio) => void;
}) {
  const { data: sessao, isPending } = useSession();
  const [estado, setEstado] = useState<Estado>('parado');
  const [mensagemErro, setMensagemErro] = useState('');
  const mesEscolhido = relatorio.competencia ?? mes;

  if (isPending) return null;

  async function salvar() {
    setEstado('salvando');
    const enviado = relatorio;
    try {
      await salvarFatura(enviado, mesEscolhido);
      setEstado('salvo');
      onSalvo(enviado);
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
        // Tira de marca-texto na lateral: avisa que é uma ação do produto, não um dado.
        borderLeft: `4px solid ${cores.marcaTexto}`,
        '@media print': { display: 'none' },
      }}
    >
      {!sessao ? (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
          <Typography variant="body2" sx={{ flex: 1 }}>
            Guarde este relatório e compare com outros meses. Entre com o Google; é opcional e o
            relatório funciona sem isso.
          </Typography>
          <Button variant="outlined" onClick={() => void entrarComGoogle()}>
            Entrar com Google
          </Button>
        </Stack>
      ) : (
        <Stack spacing={1.5}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
            <Typography variant="body2" sx={{ flex: 1 }}>
              Ao salvar, enviamos as transações (descrição, valor, data e categoria) ao seu
              histórico privado. O arquivo original da fatura nunca é enviado.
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
              <Box
                component="span"
                sx={{
                  // O mesmo grifo do relatório: passa por baixo do texto quando o aviso surge.
                  backgroundImage: `linear-gradient(${cores.marcaTexto}, ${cores.marcaTexto})`,
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: '0 80%',
                  backgroundSize: '100% 42%',
                  boxDecorationBreak: 'clone',
                  animation: 'fc-grifar 600ms cubic-bezier(.3,.7,.2,1) backwards',
                }}
              >
                Você tem alterações que ainda não estão no histórico.
              </Box>{' '}
              Salve antes de sair para não perdê-las.
            </Typography>
          )}
          {estado === 'salvo' && !pendente && (
            <Alert severity="success">
              Salvo em {mesEscolhido}. Salvar de novo o mesmo mês substitui o anterior.
            </Alert>
          )}
          {estado === 'erro' && <Alert severity="error">{mensagemErro}</Alert>}
        </Stack>
      )}
    </Paper>
  );
}
