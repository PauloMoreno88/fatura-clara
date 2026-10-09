import { useCallback, useEffect, useRef, useState } from 'react';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { AreaDaTela } from '../components/AreaDaTela';
import { DemoVisaoFutura } from '../components/DemoVisaoFutura';
import { DialogoEditarFuturo } from '../components/DialogoEditarFuturo';
import type { EdicaoFutura } from '../components/DialogoEditarFuturo';
import { TransicaoDoMes } from '../components/TransicaoDoMes';
import type { AberturaDoMes } from '../components/TransicaoDoMes';
import {
  avisoDoGastoFuturo,
  calcularVisaoFutura,
  MAX_GASTOS_FUTUROS,
  referenciaMudou,
} from '../lib/visaoFutura';
import type { EstadoVisaoFutura, PlanejamentoFuturo } from '../lib/visaoFutura';
import {
  carregarVisaoFutura,
  iniciarVisaoFutura,
  mensagemVisaoFutura,
} from '../lib/visaoFuturaApi';
import { useSalvarVisaoFutura } from '../lib/useSalvarVisaoFutura';
import {
  formatarBrl,
  formatarCompetencia,
  formatarPorcentagem,
  inicialMaiuscula,
} from '../lib/formato';
import { mesSeguinte } from '../lib/despesasFixas';
import { cores, dinheiro } from '../theme/theme';
import { useNumeroAnimado } from '../lib/useNumeroAnimado';

const nomeMes = (mes: string) => inicialMaiuscula(formatarCompetencia(mes) ?? mes);
type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'pronto'; dados: EstadoVisaoFutura };

export function TelaVisaoFutura({
  onNavegarPainel,
  onPendencia,
}: {
  onNavegarPainel: () => void;
  onPendencia: (pendente: boolean) => void;
}) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });
  const [leitura, setLeitura] = useState(0);
  const [explicacao, setExplicacao] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [erroAcao, setErroAcao] = useState('');
  const [abertura, setAbertura] = useState<AberturaDoMes | null>(null);
  const cobriu = useRef<(() => void) | null>(null);
  const iniciando = useRef(false);
  const montado = useRef(true);
  const carregar = useCallback(async () => {
    try {
      const dados = await carregarVisaoFutura();
      if (montado.current) {
        setEstado({ tipo: 'pronto', dados });
        setErroAcao('');
        setLeitura((n) => n + 1);
      }
    } catch (erro) {
      if (montado.current)
        setEstado({ tipo: 'erro', mensagem: mensagemVisaoFutura(erro) });
    }
  }, []);
  useEffect(() => {
    montado.current = true;
    void carregar();
    return () => {
      montado.current = false;
      cobriu.current?.();
    };
  }, [carregar]);
  const aoCobrir = useCallback(() => {
    setAbertura((a) => a && { ...a, fase: 'aguardando' });
    cobriu.current?.();
    cobriu.current = null;
  }, []);
  const aoTerminar = useCallback(() => {
    setAbertura(null);
    iniciando.current = false;
    requestAnimationFrame(() => {
      const titulo = document.querySelector<HTMLElement>('[data-visao-futura] h2');
      if (titulo) {
        titulo.tabIndex = -1;
        titulo.focus({ preventScroll: true });
      }
    });
  }, []);

  async function iniciar(origem?: HTMLElement) {
    if (estado.tipo !== 'pronto' || !estado.dados.referencia || iniciando.current) return;
    iniciando.current = true;
    setConfirmar(false);
    setErroAcao('');
    const retangulo = origem?.getBoundingClientRect();
    const x = retangulo ? retangulo.left + retangulo.width / 2 : window.innerWidth / 2;
    const y = retangulo ? retangulo.top + retangulo.height / 2 : window.innerHeight / 2;
    const competencia = mesSeguinte(estado.dados.referencia.competencia);
    const cobertura = new Promise<void>((resolve) => {
      cobriu.current = resolve;
    });
    setAbertura({
      tipo: 'futuro',
      competencia,
      x,
      y,
      raio: Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      ),
      fase: 'cobrindo',
      movimentoReduzido: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    try {
      const [planejamento] = await Promise.all([
        iniciarVisaoFutura(estado.dados),
        cobertura,
      ]);
      if (!montado.current) return;
      setEstado({ tipo: 'pronto', dados: { ...estado.dados, planejamento } });
      setExplicacao(false);
      window.scrollTo({ top: 0, behavior: 'instant' });
      setAbertura((a) => a && { ...a, fase: 'revelando' });
    } catch (erro) {
      cobriu.current?.();
      cobriu.current = null;
      if (!montado.current) return;
      setAbertura(null);
      iniciando.current = false;
      setErroAcao(mensagemVisaoFutura(erro));
    }
  }
  const registrarVersao = useCallback((id: string, versao: number) => {
    setEstado((e) =>
      e.tipo === 'pronto' && e.dados.planejamento?.id === id
        ? {
            ...e,
            dados: { ...e.dados, planejamento: { ...e.dados.planejamento, versao } },
          }
        : e
    );
  }, []);
  return (
    <>
      <Box sx={{ width: '100%', minWidth: 0 }} inert={abertura !== null}>
        <AreaDaTela
          titulo="Visão futura"
          descricao="Planeje o próximo mês e veja quanto suas escolhas podem economizar."
          larguraMaxima={1150}
          acoes={
            estado.tipo === 'pronto' &&
            estado.dados.planejamento &&
            !referenciaMudou(estado.dados) ? (
              <Button size="small" onClick={() => setExplicacao(true)}>
                Como funciona
              </Button>
            ) : undefined
          }
        >
          {estado.tipo === 'carregando' && (
            <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          )}
          {estado.tipo === 'erro' && (
            <Alert
              severity="error"
              action={<Button onClick={() => void carregar()}>Tentar de novo</Button>}
            >
              {estado.mensagem}
            </Alert>
          )}
          {erroAcao && (
            <Alert
              severity="error"
              sx={{ mb: 2 }}
              action={<Button onClick={() => void carregar()}>Atualizar</Button>}
            >
              {erroAcao}
            </Alert>
          )}
          {estado.tipo === 'pronto' && !estado.dados.referencia && (
            <Paper sx={{ p: { xs: 3, sm: 5 } }}>
              <TrendingUpOutlinedIcon
                sx={{ color: 'primary.main', fontSize: 36, mb: 1 }}
              />
              <Typography variant="h3" component="h2" sx={{ mb: 1 }}>
                Seu primeiro passo é salvar um mês
              </Typography>
              <Typography sx={{ color: 'text.secondary', mb: 3 }}>
                Analise uma fatura e salve o relatório no histórico. A Visão futura usa
                seu último mês salvo para criar o planejamento.
              </Typography>
              <Button variant="contained" onClick={onNavegarPainel}>
                Ir para o painel
              </Button>
            </Paper>
          )}
          {estado.tipo === 'pronto' &&
            estado.dados.referencia &&
            (!estado.dados.planejamento || referenciaMudou(estado.dados)) && (
              <>
                {estado.dados.planejamento && (
                  <Alert severity="info" sx={{ mb: 3 }}>
                    Seu último mês salvo mudou. O planejamento de{' '}
                    {nomeMes(estado.dados.planejamento.mesFuturo)} continua guardado até
                    você confirmar a substituição.
                  </Alert>
                )}
                <Paper
                  sx={{
                    p: { xs: 2.5, md: 4 },
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                    gap: 4,
                    alignItems: 'center',
                  }}
                >
                  <Box>
                    <Chip
                      label="UM NOVO OLHAR PARA O SEU MÊS"
                      size="small"
                      sx={{
                        mb: 2,
                        color: 'primary.main',
                        bgcolor: cores.marcaClara,
                        fontSize: 10,
                        letterSpacing: '.08em',
                      }}
                    />
                    <Typography
                      variant="h2"
                      component="h2"
                      sx={{ fontSize: { xs: 28, md: 36 }, mb: 2 }}
                    >
                      E se o próximo mês custasse menos?
                    </Typography>
                    <Typography sx={{ color: 'text.secondary', mb: 2 }}>
                      Comece com uma cópia do seu último mês. Retire gastos, ajuste
                      valores e inclua o que você já sabe que vem pela frente.
                    </Typography>
                    <Stack spacing={1} sx={{ mb: 3 }}>
                      {[
                        'Sua fatura original continua intacta.',
                        'Economia e saldo mudam conforme você edita.',
                        'O planejamento é salvo automaticamente na sua conta.',
                      ].map((texto) => (
                        <Box
                          key={texto}
                          sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                        >
                          <CheckCircleOutlinedIcon
                            sx={{ color: 'primary.main', fontSize: 18 }}
                          />
                          <Typography variant="body2">{texto}</Typography>
                        </Box>
                      ))}
                    </Stack>
                    <Typography variant="body2" sx={{ mb: 2, fontWeight: 600 }}>
                      Base: {nomeMes(estado.dados.referencia.competencia)} · Planejamento:{' '}
                      {nomeMes(mesSeguinte(estado.dados.referencia.competencia))}
                    </Typography>
                    <Button
                      variant="contained"
                      size="large"
                      onClick={(e) =>
                        estado.dados.planejamento
                          ? setConfirmar(true)
                          : void iniciar(e.currentTarget)
                      }
                    >
                      {estado.dados.planejamento
                        ? 'Iniciar novo planejamento'
                        : 'Iniciar planejamento'}
                    </Button>
                    <Typography
                      variant="caption"
                      sx={{ display: 'block', mt: 1.5, color: 'text.secondary' }}
                    >
                      Ao iniciar, guardamos a cópia e seus ajustes na sua conta. A criação
                      não usa IA.
                    </Typography>
                  </Box>
                  <DemoVisaoFutura />
                </Paper>
              </>
            )}
          {estado.tipo === 'pronto' &&
            estado.dados.planejamento &&
            !referenciaMudou(estado.dados) && (
              <EditorFuturo
                key={`${estado.dados.planejamento.id}-${leitura}`}
                plano={estado.dados.planejamento}
                onPendencia={onPendencia}
                onVersao={registrarVersao}
                onRecarregar={carregar}
                onReiniciar={() => setConfirmar(true)}
              />
            )}
        </AreaDaTela>
      </Box>
      <Dialog
        open={explicacao}
        onClose={() => setExplicacao(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Como funciona a Visão futura</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>
            Ajuste a cópia do último mês para planejar o próximo. Os gastos retirados
            podem ser restaurados e as alterações são salvas automaticamente.
          </Typography>
          <DemoVisaoFutura />
          <Typography variant="body2" sx={{ mt: 2, color: 'text.secondary' }}>
            As despesas fixas respeitam a vigência do próximo mês. Confira parcelas que
            terminaram e créditos que podem não se repetir.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={() => setExplicacao(false)}>
            Entendi
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={confirmar}
        onClose={() => setConfirmar(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Substituir o planejamento?</DialogTitle>
        <DialogContent>
          <Typography>
            Uma nova cópia do último mês salvo vai substituir o planejamento atual e seus
            ajustes. Esta ação não altera suas faturas reais.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmar(false)} autoFocus>
            Manter planejamento
          </Button>
          <Button variant="contained" onClick={(e) => void iniciar(e.currentTarget)}>
            Criar nova cópia
          </Button>
        </DialogActions>
      </Dialog>
      {abertura && (
        <TransicaoDoMes abertura={abertura} onCobriu={aoCobrir} onTerminou={aoTerminar} />
      )}
    </>
  );
}

function EditorFuturo({
  plano,
  onPendencia,
  onVersao,
  onRecarregar,
  onReiniciar,
}: {
  plano: PlanejamentoFuturo;
  onPendencia: (pendente: boolean) => void;
  onVersao: (id: string, versao: number) => void;
  onRecarregar: () => Promise<void>;
  onReiniciar: () => void;
}) {
  const { futuro, editar, estado, erro, bloqueado, pendente, salvar } =
    useSalvarVisaoFutura(plano, onPendencia, onVersao);
  const [edicao, setEdicao] = useState<EdicaoFutura | null>(null);
  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState('todas');
  const [resumoMobile, setResumoMobile] = useState(false);
  const [recarregarConfirmado, setRecarregarConfirmado] = useState(false);
  const numeros = calcularVisaoFutura(plano.base, futuro);
  const economiaAnimada = useNumeroAnimado(numeros.economia);
  const quantidadeRetirada = futuro.transacoes.filter((t) => !t.incluido).length;
  const categorias = [...new Set(futuro.transacoes.map((t) => t.categoria))];
  const categoriaAtiva = categorias.some((c) => c === categoria) ? categoria : 'todas';
  const gastos = futuro.transacoes.filter(
    (t) =>
      (categoriaAtiva === 'todas' || t.categoria === categoriaAtiva) &&
      t.descricao.toLocaleLowerCase('pt-BR').includes(busca.toLocaleLowerCase('pt-BR'))
  );
  function aplicar(ed: EdicaoFutura) {
    editar((f) => {
      if (ed.tipo === 'ganho')
        return {
          ...f,
          ganhos: f.ganhos.some((g) => g.id === ed.item.id)
            ? f.ganhos.map((g) => (g.id === ed.item.id ? ed.item : g))
            : [...f.ganhos, ed.item],
        };
      return {
        ...f,
        transacoes: f.transacoes.some((t) => t.id === ed.item.id)
          ? f.transacoes.map((t) => (t.id === ed.item.id ? ed.item : t))
          : [...f.transacoes, ed.item],
      };
    });
    setEdicao(null);
  }
  const resumo = <ResumoFuturo plano={plano} futuro={futuro} />;
  const status =
    estado === 'salvando'
      ? 'Salvando…'
      : estado === 'erro'
        ? 'Alterações não salvas'
        : pendente
          ? 'Salvamento pendente…'
          : 'Salvo automaticamente';
  return (
    <Box data-visao-futura sx={{ pb: { xs: 11, md: 0 } }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ mb: 2, alignItems: { sm: 'center' } }}
      >
        <Box sx={{ flex: 1 }}>
          <Typography variant="h3" component="h2">
            Planejamento de {nomeMes(plano.mesFuturo)}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
            Referência: {nomeMes(plano.mesBase)} · Seus ajustes afetam apenas esta cópia.
          </Typography>
        </Box>
        <Typography
          role="status"
          sx={{
            fontSize: 13,
            color: estado === 'erro' ? 'error.main' : 'text.secondary',
            display: 'flex',
            alignItems: 'center',
            gap: 0.75,
          }}
        >
          {estado === 'salvando' ? (
            <CircularProgress size={14} />
          ) : (
            !pendente && (
              <CheckCircleOutlinedIcon sx={{ fontSize: 16, color: 'primary.main' }} />
            )
          )}
          {status}
        </Typography>
      </Stack>
      {erro && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            bloqueado ? (
              <Button onClick={() => setRecarregarConfirmado(true)}>Reabrir</Button>
            ) : (
              <Button onClick={() => void salvar()}>Salvar novamente</Button>
            )
          }
        >
          {erro}
        </Alert>
      )}
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>
        Gastos e renda foram copiados como ponto de partida. As despesas fixas seguem a
        vigência do próximo mês. Revise compras que não se repetem, parcelas encerradas e
        créditos.
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 320px' },
          alignItems: 'start',
          gap: 3,
        }}
      >
        <Stack spacing={3}>
          <Paper sx={{ overflow: 'hidden' }}>
            <Box sx={{ p: { xs: 2, sm: 2.5 } }}>
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 2 }}>
                <Typography sx={{ fontWeight: 650, fontSize: 18, flex: 1 }}>
                  Gastos previstos
                </Typography>
                <Button
                  startIcon={<AddOutlinedIcon />}
                  size="small"
                  disabled={bloqueado || futuro.transacoes.length >= MAX_GASTOS_FUTUROS}
                  onClick={() =>
                    setEdicao({
                      tipo: 'gasto',
                      item: {
                        id: crypto.randomUUID(),
                        descricao: '',
                        valor: 0,
                        categoria: 'Outros',
                        origem: 'manual',
                        incluido: true,
                      },
                    })
                  }
                >
                  Adicionar
                </Button>
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField
                  size="small"
                  label="Buscar gasto"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  sx={{ flex: 1 }}
                />
                <TextField
                  select
                  size="small"
                  label="Categoria"
                  value={categoriaAtiva}
                  onChange={(e) => setCategoria(e.target.value)}
                  sx={{ minWidth: 170 }}
                >
                  <MenuItem value="todas">Todas</MenuItem>
                  {categorias.map((c) => (
                    <MenuItem key={c} value={c}>
                      {c}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>
              {quantidadeRetirada > 0 && (
                <Typography
                  variant="caption"
                  sx={{ display: 'block', mt: 1.5, color: 'text.secondary' }}
                >
                  {quantidadeRetirada}{' '}
                  {quantidadeRetirada === 1 ? 'gasto retirado' : 'gastos retirados'}. Use
                  “Restaurar” para voltar a incluir.
                </Typography>
              )}
            </Box>
            <Divider />
            <Stack divider={<Divider />}>
              {gastos.map((gasto) => {
                const anterior = plano.base.transacoes.find((t) => t.id === gasto.id);
                const aviso = avisoDoGastoFuturo(gasto, plano.base);
                return (
                  <Box
                    key={gasto.id}
                    sx={{
                      p: { xs: 2, sm: 2.5 },
                      opacity: gasto.incluido ? 1 : 0.65,
                      bgcolor: gasto.incluido ? undefined : cores.papel,
                    }}
                  >
                    <Box sx={{ display: 'flex', gap: 2, alignItems: 'baseline' }}>
                      <Typography
                        sx={{
                          flex: 1,
                          minWidth: 0,
                          fontWeight: 600,
                          overflowWrap: 'anywhere',
                          textDecoration: gasto.incluido ? undefined : 'line-through',
                        }}
                      >
                        {gasto.descricao}
                      </Typography>
                      <Typography
                        sx={{
                          ...dinheiro,
                          fontSize: 15,
                          whiteSpace: 'nowrap',
                          textDecoration: gasto.incluido ? undefined : 'line-through',
                        }}
                      >
                        {formatarBrl(gasto.valor)}
                      </Typography>
                    </Box>
                    <Typography
                      variant="caption"
                      sx={{ color: 'text.secondary', display: 'block', mt: 0.5 }}
                    >
                      {gasto.categoria}
                      {gasto.banco ? ` · ${gasto.banco}` : ''}
                      {gasto.origem === 'fixa' ? ' · Despesa fixa' : ''}
                      {gasto.parcelamento
                        ? ` · Parcela ${gasto.parcelamento.parcelaAtual}/${gasto.parcelamento.parcelaTotal}`
                        : ''}
                      {!anterior
                        ? ' · Novo gasto'
                        : anterior.valor !== gasto.valor
                          ? ` · Antes: ${formatarBrl(anterior.valor)}`
                          : ''}
                    </Typography>
                    {aviso && (
                      <Typography
                        variant="caption"
                        sx={{ color: 'warning.dark', display: 'block', mt: 0.5 }}
                      >
                        {aviso}
                      </Typography>
                    )}
                    <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                      <Button
                        size="small"
                        variant={gasto.incluido ? 'outlined' : 'contained'}
                        disabled={bloqueado}
                        aria-pressed={!gasto.incluido}
                        aria-label={`${gasto.incluido ? 'Retirar' : 'Restaurar'} ${gasto.descricao}`}
                        onClick={() =>
                          editar((f) => ({
                            ...f,
                            transacoes: f.transacoes.map((t) =>
                              t.id === gasto.id ? { ...t, incluido: !t.incluido } : t
                            ),
                          }))
                        }
                      >
                        {gasto.incluido ? 'Retirar' : 'Restaurar'}
                      </Button>
                      <Button
                        size="small"
                        startIcon={<EditOutlinedIcon />}
                        disabled={bloqueado}
                        aria-label={`Editar ${gasto.descricao}`}
                        onClick={() => setEdicao({ tipo: 'gasto', item: gasto })}
                      >
                        Editar
                      </Button>
                    </Box>
                  </Box>
                );
              })}
            </Stack>
            {!gastos.length && (
              <Typography sx={{ p: 3, color: 'text.secondary' }}>
                Nenhum gasto encontrado. Adicione um gasto ou ajuste o filtro.
              </Typography>
            )}
          </Paper>
          <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1 }}>
              <Typography sx={{ flex: 1, fontWeight: 650, fontSize: 18 }}>
                Renda prevista
              </Typography>
              <Button
                size="small"
                startIcon={<AddOutlinedIcon />}
                disabled={bloqueado || futuro.ganhos.length >= 50}
                onClick={() =>
                  setEdicao({
                    tipo: 'ganho',
                    item: { id: crypto.randomUUID(), descricao: '', valor: 0 },
                  })
                }
              >
                Adicionar
              </Button>
            </Stack>
            {!futuro.ganhos.length && (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Informe a renda para visualizar o saldo previsto.
              </Typography>
            )}
            <Stack divider={<Divider />}>
              {futuro.ganhos.map((g) => (
                <Box key={g.id} sx={{ py: 1.5 }}>
                  <Box sx={{ display: 'flex', gap: 2, alignItems: 'baseline' }}>
                    <Typography sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                      {g.descricao}
                    </Typography>
                    <Typography sx={{ ...dinheiro, fontSize: 15 }}>
                      {formatarBrl(g.valor)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                    <Button
                      size="small"
                      disabled={bloqueado}
                      onClick={() => setEdicao({ tipo: 'ganho', item: g })}
                    >
                      Editar
                    </Button>
                    <Button
                      size="small"
                      disabled={bloqueado}
                      onClick={() =>
                        editar((f) => ({
                          ...f,
                          ganhos: f.ganhos.filter((item) => item.id !== g.id),
                        }))
                      }
                    >
                      Retirar renda
                    </Button>
                  </Box>
                </Box>
              ))}
            </Stack>
          </Paper>
          <Box>
            <Button
              variant="outlined"
              disabled={pendente || estado === 'salvando'}
              onClick={onReiniciar}
            >
              Restaurar cópia do mês de referência
            </Button>
            <Typography
              variant="caption"
              sx={{ display: 'block', mt: 1, color: 'text.secondary' }}
            >
              Cria uma nova cópia e pede confirmação antes de substituir seus ajustes.
            </Typography>
          </Box>
        </Stack>
        <Box sx={{ display: { xs: 'none', md: 'block' }, position: 'sticky', top: 24 }}>
          {resumo}
        </Box>
      </Box>
      <Box
        sx={{
          display: { xs: 'block', md: 'none' },
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 1100,
          bgcolor: 'background.paper',
          borderTop: `1px solid ${cores.linha}`,
          boxShadow: '0 -4px 20px #26303a0a',
          pb: 'env(safe-area-inset-bottom)',
        }}
      >
        <Button
          fullWidth
          onClick={() => setResumoMobile(true)}
          sx={{
            py: 1.5,
            px: 2,
            display: 'flex',
            justifyContent: 'space-between',
            gap: 2,
            textAlign: 'left',
            borderRadius: 0,
          }}
          aria-label="Abrir comparação completa do planejamento"
        >
          <Box>
            <Typography
              component="span"
              sx={{ display: 'block', fontSize: 11, color: 'text.secondary' }}
            >
              Gasto previsto
            </Typography>
            <Typography component="span" sx={{ ...dinheiro, fontSize: 15 }}>
              {formatarBrl(numeros.gastosFuturos)}
            </Typography>
          </Box>
          <Box sx={{ textAlign: 'right' }}>
            <Typography
              component="span"
              sx={{ display: 'block', fontSize: 11, color: 'text.secondary' }}
            >
              {numeros.economia >= 0 ? 'Economia estimada' : 'Aumento previsto'}
            </Typography>
            <Typography
              component="span"
              sx={{
                ...dinheiro,
                fontSize: 15,
                color: numeros.economia >= 0 ? 'primary.main' : 'warning.dark',
              }}
            >
              {formatarBrl(Math.abs(economiaAnimada))} ↗
            </Typography>
          </Box>
        </Button>
      </Box>
      <Dialog
        open={resumoMobile}
        onClose={() => setResumoMobile(false)}
        fullWidth
        maxWidth="xs"
        aria-labelledby="resumo-futuro-titulo"
      >
        <DialogTitle id="resumo-futuro-titulo">Sua comparação</DialogTitle>
        <DialogContent>{resumo}</DialogContent>
        <DialogActions>
          <Button onClick={() => setResumoMobile(false)}>Continuar planejando</Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={recarregarConfirmado}
        onClose={() => setRecarregarConfirmado(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Reabrir a versão salva?</DialogTitle>
        <DialogContent>
          <Typography>
            As alterações desta tela que ainda não foram salvas serão descartadas. O
            planejamento salvo na sua conta será carregado.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRecarregarConfirmado(false)}>Continuar aqui</Button>
          <Button
            variant="contained"
            onClick={() => {
              onPendencia(false);
              void onRecarregar();
            }}
          >
            Reabrir
          </Button>
        </DialogActions>
      </Dialog>
      {edicao && (
        <DialogoEditarFuturo
          key={`${edicao.tipo}-${edicao.item.id}`}
          edicao={edicao}
          onFechar={() => setEdicao(null)}
          onSalvar={aplicar}
        />
      )}
    </Box>
  );
}

function ResumoFuturo({
  plano,
  futuro,
}: {
  plano: PlanejamentoFuturo;
  futuro: PlanejamentoFuturo['futuro'];
}) {
  const n = calcularVisaoFutura(plano.base, futuro);
  const economia = useNumeroAnimado(n.economia);
  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Box sx={{ p: 2.5, bgcolor: cores.tinta, color: '#fff' }}>
        <Typography sx={{ fontSize: 13, opacity: 0.8 }}>
          {n.economia >= 0 ? 'Economia estimada' : 'Aumento previsto nos gastos'}
        </Typography>
        <Typography
          sx={{
            ...dinheiro,
            fontSize: 30,
            mt: 1,
            color: n.economia >= 0 ? '#a8e1cc' : '#ffb4a8',
          }}
        >
          {formatarBrl(Math.abs(economia))}
        </Typography>
        {n.fracao !== null && (
          <Typography sx={{ fontSize: 13, opacity: 0.8, mt: 0.5 }}>
            {formatarPorcentagem(Math.abs(n.fracao))}{' '}
            {n.economia >= 0 ? 'a menos' : 'a mais'} que o mês de referência
          </Typography>
        )}
      </Box>
      <Box sx={{ p: 2.5 }}>
        <Typography sx={{ fontWeight: 650, mb: 2 }}>Anterior × planejado</Typography>
        <Box
          component="dl"
          sx={{
            m: 0,
            display: 'grid',
            gridTemplateColumns: '1fr auto',
            gap: 1,
            '& dt': { fontSize: 13, color: 'text.secondary' },
            '& dd': { ...dinheiro, m: 0, fontSize: 14, textAlign: 'right' },
          }}
        >
          <dt>Gastos de {formatarCompetencia(plano.mesBase)}</dt>
          <dd>{formatarBrl(n.gastosBase)}</dd>
          <dt>Gastos previstos</dt>
          <dd>{formatarBrl(n.gastosFuturos)}</dd>
          <dt>Renda anterior</dt>
          <dd>{plano.base.ganhos.length ? formatarBrl(n.rendaBase) : '—'}</dd>
          <dt>Renda prevista</dt>
          <dd>{futuro.ganhos.length ? formatarBrl(n.rendaFutura) : '—'}</dd>
          <dt>Saldo anterior</dt>
          <dd>{n.saldoBase === null ? '—' : formatarBrl(n.saldoBase)}</dd>
          <dt>Saldo previsto</dt>
          <dd>{n.saldoFuturo === null ? '—' : formatarBrl(n.saldoFuturo)}</dd>
        </Box>
        {n.variacaoRenda !== 0 && (
          <Typography
            variant="caption"
            sx={{ display: 'block', mt: 2, color: 'text.secondary' }}
          >
            Variação da renda: {n.variacaoRenda > 0 ? '+' : '−'}
            {formatarBrl(Math.abs(n.variacaoRenda))}. Esse valor afeta o saldo e não entra
            na economia de gastos.
          </Typography>
        )}
        <Divider sx={{ my: 2 }} />
        <Typography sx={{ fontSize: 13, fontWeight: 600, mb: 1.5 }}>
          Gastos por categoria
        </Typography>
        <Stack spacing={1.25}>
          {n.categorias.map((c) => (
            <Box key={c.categoria}>
              <Box
                sx={{
                  display: 'flex',
                  gap: 1,
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                }}
              >
                <Typography sx={{ fontSize: 12 }}>{c.categoria}</Typography>
                <Typography
                  sx={{
                    ...dinheiro,
                    fontSize: 11,
                    fontWeight: 400,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {formatarBrl(c.anterior)} → {formatarBrl(c.futuro)}
                </Typography>
              </Box>
              <Box
                aria-hidden
                sx={{ height: 4, bgcolor: cores.linhaSuave, borderRadius: 2, mt: 0.5 }}
              >
                <Box
                  sx={{
                    height: '100%',
                    borderRadius: 2,
                    bgcolor: c.futuro <= c.anterior ? 'primary.main' : 'warning.main',
                    width: `${Math.min(100, Math.max(0, c.futuro / Math.max(c.anterior, c.futuro, 1)) * 100)}%`,
                    transition: 'width 250ms ease',
                  }}
                />
              </Box>
            </Box>
          ))}
        </Stack>
        <Typography
          variant="caption"
          sx={{ display: 'block', mt: 2, color: 'text.secondary' }}
        >
          Estimativa baseada nas suas escolhas. O mês original permanece como referência.
        </Typography>
      </Box>
    </Paper>
  );
}
