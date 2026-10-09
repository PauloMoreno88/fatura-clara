import { useEffect, useState } from 'react';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import EditCalendarIcon from '@mui/icons-material/EditCalendarOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMoreOutlined';
import ScheduleIcon from '@mui/icons-material/Schedule';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Collapse from '@mui/material/Collapse';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { AreaDaTela } from '../components/AreaDaTela';
import { BlocoDoResumo } from '../components/BlocoDoResumo';
import { DialogoMudarMes } from '../components/DialogoMudarMes';
import { entrarComGoogle, useSession } from '../lib/authCliente';
import { formatarBrl, formatarCompetencia, inicialMaiuscula } from '../lib/formato';
import { resumirMes } from '../lib/despesasFixas';
import {
  apagarFatura,
  FalhaNoHistorico,
  gerarResumoDoMes,
  listarFaturas,
} from '../lib/historico';
import { mensagemDeFalhaDoResumo } from '../lib/useResumoMensal';
import { useDespesasFixas } from '../lib/useDespesasFixas';
import { dinheiro } from '../theme/theme';
import type { ResumoDoMes } from '../lib/despesasFixas';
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
  onAbrir: (competencia: string, origem?: HTMLElement) => Promise<void>;
  onComparar: () => void;
}) {
  const { data: sessao, isPending } = useSession();
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState('');
  // Registro cujo mês está sendo mudado (diálogo aberto).
  const [mudandoMes, setMudandoMes] = useState<string | null>(null);
  // Muda para recarregar a lista (depois de mudar um mês, o total e os pagos mudam junto).
  const [versao, setVersao] = useState(0);
  const [aviso, setAviso] = useState('');
  // Mês cujo resumo em texto está sendo gerado e o último erro dessa geração.
  const [gerandoResumo, setGerandoResumo] = useState<string | null>(null);
  const [erroResumo, setErroResumo] = useState<{ mes: string; mensagem: string } | null>(
    null
  );
  // Meses com o resumo aberto.
  const [abertos, setAbertos] = useState<ReadonlySet<string>>(new Set());
  // O total do mês inclui as despesas fixas, como no relatório e na comparação.
  const { despesas: regrasFixas, carregando: carregandoFixas } = useDespesasFixas();

  function alternarResumo(competencia: string) {
    setAbertos((atual) => {
      const novo = new Set(atual);
      if (!novo.delete(competencia)) novo.add(competencia);
      return novo;
    });
  }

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
  }, [sessao, versao]);

  async function abrir(competencia: string, origem: HTMLElement) {
    setAbrindo(competencia);
    setErroAcao('');
    try {
      await onAbrir(competencia, origem);
    } catch {
      setErroAcao('Não foi possível abrir esse mês agora.');
      setAbrindo(null);
    }
  }

  async function gerarResumo(competencia: string) {
    setGerandoResumo(competencia);
    setErroResumo(null);
    try {
      const { texto } = await gerarResumoDoMes(competencia);
      setEstado((e) =>
        e.tipo === 'pronto'
          ? {
              tipo: 'pronto',
              faturas: e.faturas.map((f) =>
                f.competencia === competencia ? { ...f, resumo: texto } : f
              ),
            }
          : e
      );
    } catch (erro) {
      setErroResumo({ mes: competencia, mensagem: mensagemDeFalhaDoResumo(erro) });
    } finally {
      setGerandoResumo(null);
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

      {sessao &&
        (estado.tipo === 'carregando' ||
          (estado.tipo === 'pronto' && carregandoFixas)) && <CircularProgress />}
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

      {aviso && (
        <Alert severity="success" onClose={() => setAviso('')} sx={{ mb: 2 }}>
          {aviso}
        </Alert>
      )}

      {erroAcao && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {erroAcao}
        </Alert>
      )}

      {sessao &&
        estado.tipo === 'pronto' &&
        !carregandoFixas &&
        estado.faturas.length > 0 && (
          <Paper sx={{ overflow: 'hidden' }}>
            <Stack divider={<Divider />}>
              {estado.faturas.map((f) => {
                const resumo = resumirMes(f, regrasFixas);
                const aberto = abertos.has(f.competencia);
                const idResumo = `resumo-${f.competencia}`;
                const nomeDoMes = inicialMaiuscula(
                  formatarCompetencia(f.competencia) ?? f.competencia
                );
                return (
                  <Box key={f.competencia}>
                    <Box
                      sx={{
                        px: { xs: 2, sm: 3 },
                        py: 2,
                        display: 'flex',
                        alignItems: 'center',
                        gap: { xs: 1, sm: 2 },
                        flexWrap: 'wrap',
                      }}
                    >
                      {/* O mês (nome e valor) abre e fecha o resumo; "Abrir" e apagar ficam de fora. */}
                      <ButtonBase
                        onClick={() => alternarResumo(f.competencia)}
                        aria-expanded={aberto}
                        aria-controls={idResumo}
                        sx={{
                          flex: 1,
                          minWidth: 200,
                          display: 'flex',
                          alignItems: 'center',
                          gap: { xs: 1, sm: 2 },
                          textAlign: 'left',
                          borderRadius: 1,
                          mx: -1,
                          px: 1,
                          py: 0.5,
                          '&:hover': { bgcolor: 'action.hover' },
                          '&.Mui-focusVisible': {
                            outline: '2px solid',
                            outlineColor: 'primary.main',
                          },
                        }}
                      >
                        <ExpandMoreIcon
                          sx={{
                            color: 'text.secondary',
                            transform: aberto ? 'rotate(180deg)' : 'none',
                            transition: 'transform 200ms',
                          }}
                        />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Box
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 1,
                              flexWrap: 'wrap',
                            }}
                          >
                            <Typography sx={{ fontWeight: 650, fontSize: 17 }}>
                              {nomeDoMes}
                            </Typography>
                            <FlagDePagamento pagamentos={f.pagamentos} />
                          </Box>
                          <Typography variant="body2" color="text.secondary">
                            {f.quantidade}{' '}
                            {f.quantidade === 1 ? 'transação' : 'transações'}
                          </Typography>
                        </Box>
                        <Typography
                          sx={{
                            ...dinheiro,
                            fontSize: 16,
                            minWidth: 110,
                            textAlign: 'right',
                          }}
                        >
                          {formatarBrl(resumo.despesasTotais)}
                        </Typography>
                      </ButtonBase>
                      <Button
                        variant="outlined"
                        disabled={abrindo !== null}
                        onClick={(event) =>
                          void abrir(f.competencia, event.currentTarget)
                        }
                      >
                        {abrindo === f.competencia ? 'Abrindo…' : 'Abrir'}
                      </Button>
                      <IconButton
                        aria-label={`Mudar o mês de ${formatarCompetencia(f.competencia) ?? f.competencia}`}
                        title="Mudar mês"
                        onClick={() => setMudandoMes(f.competencia)}
                      >
                        <EditCalendarIcon />
                      </IconButton>
                      <IconButton
                        aria-label={`Apagar a fatura de ${formatarCompetencia(f.competencia) ?? f.competencia}`}
                        onClick={() => void apagar(f.competencia)}
                      >
                        <DeleteOutlineIcon />
                      </IconButton>
                    </Box>
                    <Collapse in={aberto} id={idResumo} unmountOnExit>
                      <Box sx={{ pl: { xs: 6, sm: 8 }, pr: { xs: 2, sm: 3 }, pb: 2 }}>
                        <BlocoDoResumo
                          texto={f.resumo}
                          gerando={gerandoResumo === f.competencia}
                          erro={
                            erroResumo?.mes === f.competencia ? erroResumo.mensagem : ''
                          }
                          onGerar={() => void gerarResumo(f.competencia)}
                        />
                      </Box>
                      <ResumoMes resumo={resumo} />
                    </Collapse>
                  </Box>
                );
              })}
            </Stack>
          </Paper>
        )}
      <DialogoMudarMes
        mes={mudandoMes}
        mesesSalvos={
          estado.tipo === 'pronto' ? estado.faturas.map((f) => f.competencia) : []
        }
        onFechar={() => setMudandoMes(null)}
        onMudado={(novoMes) => {
          const de = mudandoMes ? (formatarCompetencia(mudandoMes) ?? mudandoMes) : '';
          setMudandoMes(null);
          setAviso(
            `${inicialMaiuscula(de)} agora está em ${formatarCompetencia(novoMes) ?? novoMes}.`
          );
          setVersao((v) => v + 1);
        }}
      />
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

/** Resumo do mês, como numa fatura passada a limpo: as despesas, os ganhos e o que sobrou. */
function ResumoMes({ resumo }: { resumo: ResumoDoMes }) {
  const estourou = resumo.saldo !== undefined && resumo.saldo < 0;
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        // Alinha com o nome do mês (depois da seta) e limita a largura, para o valor não
        // ficar longe do rótulo em tela grande.
        pl: { xs: 6, sm: 8 },
        pr: { xs: 2, sm: 3 },
        pb: 2.5,
        maxWidth: 520,
        display: 'grid',
        gridTemplateColumns: '1fr auto',
        columnGap: 3,
        rowGap: 0.75,
        '& dt': { fontSize: 14, color: 'text.secondary' },
        '& dd': { m: 0, ...dinheiro, fontSize: 14, textAlign: 'right' },
      }}
    >
      <dt>Gastos das faturas</dt>
      <dd>{formatarBrl(resumo.gastosDasFaturas)}</dd>
      <dt>Despesas fixas</dt>
      <dd>{formatarBrl(resumo.despesasFixas)}</dd>

      <LinhaDeTotal />
      <Box component="dt" sx={{ color: 'text.primary !important', fontWeight: 600 }}>
        Despesas totais
      </Box>
      <Box component="dd" sx={{ fontWeight: 600 }}>
        {formatarBrl(resumo.despesasTotais)}
      </Box>
      <dt>Ganhos</dt>
      {resumo.ganhos > 0 ? (
        <dd>{formatarBrl(resumo.ganhos)}</dd>
      ) : (
        <Box
          component="dd"
          sx={{ fontFamily: 'inherit !important', color: 'text.secondary' }}
        >
          não informados
        </Box>
      )}

      <LinhaDeTotal />
      <Box component="dt" sx={{ color: 'text.primary !important', fontWeight: 650 }}>
        Saldo final
      </Box>
      {resumo.saldo === undefined ? (
        <Box
          component="dd"
          sx={{ fontFamily: 'inherit !important', color: 'text.secondary' }}
        >
          informe a renda no relatório
        </Box>
      ) : (
        <Box
          component="dd"
          sx={{ fontWeight: 650, color: estourou ? 'warning.dark' : 'secondary.main' }}
        >
          {estourou ? '– ' : ''}
          {formatarBrl(Math.abs(resumo.saldo))}
        </Box>
      )}
    </Box>
  );
}

/** O traço antes de um total, ocupando as duas colunas. */
function LinhaDeTotal() {
  return (
    <Box
      aria-hidden
      sx={{
        gridColumn: '1 / -1',
        borderTop: '1px solid',
        borderColor: 'divider',
        my: 0.5,
      }}
    />
  );
}
