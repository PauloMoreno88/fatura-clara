import { useEffect, useState } from 'react';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import ScheduleIcon from '@mui/icons-material/Schedule';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { AreaDaTela } from '../components/AreaDaTela';
import { entrarComGoogle, useSession } from '../lib/authCliente';
import { formatarBrl, formatarCompetencia, inicialMaiuscula } from '../lib/formato';
import { apagarFatura, FalhaNoHistorico, listarFaturas } from '../lib/historico';
import { dinheiro } from '../theme/theme';
import type { ResumoFatura } from '../lib/historico';

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'pronto'; faturas: ResumoFatura[] }
  | { tipo: 'erro'; mensagem: string };

export function TelaHistorico({
  onAbrir,
  onComparar,
}: {
  /** Carrega o mês escolhido e leva para a tela de relatório. */
  onAbrir: (competencia: string) => Promise<void>;
  onComparar: () => void;
}) {
  const { data: sessao, isPending } = useSession();
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState('');

  useEffect(() => {
    if (!sessao) return;
    let ativo = true;
    listarFaturas()
      .then((faturas) => ativo && setEstado({ tipo: 'pronto', faturas }))
      .catch((erro) => {
        if (!ativo) return;
        const motivo = erro instanceof FalhaNoHistorico ? erro.motivo : 'indisponivel';
        setEstado({
          tipo: 'erro',
          mensagem:
            motivo === 'rede'
              ? 'Sem conexão. Tente de novo.'
              : 'Não foi possível carregar o histórico agora.',
        });
      });
    return () => {
      ativo = false;
    };
  }, [sessao]);

  async function abrir(competencia: string) {
    setAbrindo(competencia);
    setErroAcao('');
    try {
      await onAbrir(competencia);
    } catch {
      setErroAcao('Não foi possível abrir esse mês agora.');
      setAbrindo(null);
    }
  }

  async function apagar(competencia: string) {
    const nome = formatarCompetencia(competencia) ?? competencia;
    if (
      !window.confirm(
        `Apagar a fatura de ${nome} do histórico? Isso não pode ser desfeito.`
      )
    )
      return;
    setErroAcao('');
    try {
      await apagarFatura(competencia);
      setEstado((e) =>
        e.tipo === 'pronto'
          ? {
              tipo: 'pronto',
              faturas: e.faturas.filter((f) => f.competencia !== competencia),
            }
          : e
      );
    } catch {
      setErroAcao('Não foi possível apagar agora.');
    }
  }

  return (
    <AreaDaTela
      titulo="Seu histórico"
      acoes={
        sessao && estado.tipo === 'pronto' && estado.faturas.length >= 2 ? (
          <Button variant="outlined" onClick={onComparar}>
            Comparar meses
          </Button>
        ) : undefined
      }
    >
      {isPending && <CircularProgress />}

      {!isPending && !sessao && (
        <Paper sx={{ p: 3 }}>
          <Typography sx={{ mb: 2 }}>
            Entre com o Google para ver as faturas que você salvou.
          </Typography>
          <Button variant="contained" onClick={() => void entrarComGoogle()}>
            Entrar com Google
          </Button>
        </Paper>
      )}

      {sessao && estado.tipo === 'carregando' && <CircularProgress />}
      {sessao && estado.tipo === 'erro' && (
        <Alert severity="error">{estado.mensagem}</Alert>
      )}

      {sessao && estado.tipo === 'pronto' && estado.faturas.length === 0 && (
        <Paper sx={{ p: 3 }}>
          <Typography>
            Nada salvo ainda. Gere um relatório e use <strong>Salvar no histórico</strong>
            .
          </Typography>
        </Paper>
      )}

      {erroAcao && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {erroAcao}
        </Alert>
      )}

      {sessao && estado.tipo === 'pronto' && estado.faturas.length > 0 && (
        <Paper sx={{ overflow: 'hidden' }}>
          <Stack divider={<Divider />}>
            {estado.faturas.map((f) => (
              <Box
                key={f.competencia}
                sx={{
                  px: { xs: 2, sm: 3 },
                  py: 2,
                  display: 'flex',
                  alignItems: 'center',
                  gap: { xs: 1, sm: 2 },
                  flexWrap: 'wrap',
                }}
              >
                <Box sx={{ flex: 1, minWidth: 140 }}>
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      flexWrap: 'wrap',
                    }}
                  >
                    <Typography sx={{ fontWeight: 650, fontSize: 17 }}>
                      {inicialMaiuscula(
                        formatarCompetencia(f.competencia) ?? f.competencia
                      )}
                    </Typography>
                    <FlagDePagamento pagamentos={f.pagamentos} />
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    {f.quantidade} {f.quantidade === 1 ? 'transação' : 'transações'}
                  </Typography>
                </Box>
                <Typography
                  sx={{ ...dinheiro, fontSize: 16, minWidth: 110, textAlign: 'right' }}
                >
                  {formatarBrl(f.total)}
                </Typography>
                <Button
                  variant="outlined"
                  disabled={abrindo !== null}
                  onClick={() => void abrir(f.competencia)}
                >
                  {abrindo === f.competencia ? 'Abrindo…' : 'Abrir'}
                </Button>
                <IconButton
                  aria-label={`Apagar a fatura de ${formatarCompetencia(f.competencia) ?? f.competencia}`}
                  onClick={() => void apagar(f.competencia)}
                >
                  <DeleteOutlineIcon />
                </IconButton>
              </Box>
            ))}
          </Stack>
        </Paper>
      )}
    </AreaDaTela>
  );
}

/** "Tudo pago" ou quantos itens do mês ainda faltam pagar. Sem itens a pagar, não mostra nada. */
function FlagDePagamento({ pagamentos }: { pagamentos: ResumoFatura['pagamentos'] }) {
  if (pagamentos.total === 0) return null;
  const tudoPago = pagamentos.pagos >= pagamentos.total;
  return (
    <Chip
      size="small"
      icon={tudoPago ? <CheckCircleOutlineIcon /> : <ScheduleIcon />}
      label={tudoPago ? 'Tudo pago' : `${pagamentos.pagos} de ${pagamentos.total} pagos`}
      sx={{
        height: 22,
        fontSize: 12,
        fontWeight: 600,
        color: tudoPago ? '#1A6B3E' : '#8A6410',
        bgcolor: tudoPago ? '#E8F5EE' : '#FDF6E7',
        border: `1px solid ${tudoPago ? '#9ACFB5' : '#F3E3BE'}`,
        '& .MuiChip-icon': { fontSize: 15, color: 'inherit' },
      }}
    />
  );
}
