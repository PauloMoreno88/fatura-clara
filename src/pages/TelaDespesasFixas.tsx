import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { AreaDaTela } from '../components/AreaDaTela';
import { entrarComGoogle, useSession } from '../lib/authCliente';
import { CORES_CATEGORIA } from '../lib/cores';
import {
  apagarDespesaFixa,
  criarDespesaFixa,
  encerrarDespesaFixa,
  listarDespesasFixas,
} from '../lib/despesasFixasApi';
import { totalDasFixas } from '../lib/despesasFixas';
import { converterValorBr, formatarBrl, formatarCompetencia } from '../lib/formato';
import { FalhaNoHistorico } from '../lib/historico';
import { dinheiro } from '../theme/theme';
import { CATEGORIAS } from '../types';
import type { DespesaFixa } from '../lib/despesasFixas';
import type { Categoria } from '../types';

function mesAtual(): string {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
}

const MES_VALIDO = /^\d{4}-(0[1-9]|1[0-2])$/;

function nomeDoMes(mes: string): string {
  return formatarCompetencia(mes) ?? mes;
}

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'pronto'; despesas: DespesaFixa[] }
  | { tipo: 'erro'; mensagem: string };

export function TelaDespesasFixas() {
  const { data: sessao, isPending } = useSession();
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });
  const [erroAcao, setErroAcao] = useState('');
  const [aEncerrar, setAEncerrar] = useState<DespesaFixa | null>(null);
  const [fimEscolhido, setFimEscolhido] = useState(mesAtual());

  // Formulário
  const [descricao, setDescricao] = useState('');
  const [valorTexto, setValorTexto] = useState('');
  const [categoria, setCategoria] = useState<Categoria>('Casa/Moradia');
  const [inicioMes, setInicioMes] = useState(mesAtual());
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!sessao) return;
    let ativo = true;
    listarDespesasFixas()
      .then((despesas) => ativo && setEstado({ tipo: 'pronto', despesas }))
      .catch(() => ativo && setEstado({ tipo: 'erro', mensagem: 'Não foi possível carregar suas despesas fixas agora.' }));
    return () => {
      ativo = false;
    };
  }, [sessao]);

  const valor = converterValorBr(valorTexto);
  const formularioValido =
    descricao.trim().length > 0 && valor !== null && valor > 0 && MES_VALIDO.test(inicioMes);

  async function adicionar(evento: FormEvent) {
    evento.preventDefault();
    if (!formularioValido || valor === null) return;
    setEnviando(true);
    setErroAcao('');
    try {
      const nova = await criarDespesaFixa({ descricao: descricao.trim(), valor, categoria, inicioMes });
      setEstado((e) => (e.tipo === 'pronto' ? { tipo: 'pronto', despesas: [nova, ...e.despesas] } : e));
      setDescricao('');
      setValorTexto('');
    } catch (erro) {
      setErroAcao(
        erro instanceof FalhaNoHistorico && erro.motivo === 'limite'
          ? 'Você chegou ao limite de 100 despesas fixas. Apague alguma para cadastrar outra.'
          : 'Não foi possível adicionar agora. Tente de novo.'
      );
    } finally {
      setEnviando(false);
    }
  }

  async function confirmarEncerramento() {
    if (!aEncerrar) return;
    const alvo = aEncerrar;
    setErroAcao('');
    try {
      await encerrarDespesaFixa(alvo.id, fimEscolhido);
      setEstado((e) =>
        e.tipo === 'pronto'
          ? { tipo: 'pronto', despesas: e.despesas.map((d) => (d.id === alvo.id ? { ...d, fimMes: fimEscolhido } : d)) }
          : e
      );
      setAEncerrar(null);
    } catch {
      setErroAcao('Não foi possível encerrar agora. Confira se o mês não é anterior ao início.');
      setAEncerrar(null);
    }
  }

  async function apagar(d: DespesaFixa) {
    if (!window.confirm(`Apagar "${d.descricao}"? Ela deixa de aparecer em todos os meses, inclusive nos passados.`)) return;
    setErroAcao('');
    try {
      await apagarDespesaFixa(d.id);
      setEstado((e) =>
        e.tipo === 'pronto' ? { tipo: 'pronto', despesas: e.despesas.filter((x) => x.id !== d.id) } : e
      );
    } catch {
      setErroAcao('Não foi possível apagar agora.');
    }
  }

  const ativas = estado.tipo === 'pronto' ? estado.despesas.filter((d) => d.fimMes === null) : [];

  return (
    <AreaDaTela
      titulo="Despesas fixas"
      descricao="Cadastre o que se repete todo mês, como aluguel, condomínio e internet. Elas entram no relatório e na comparação de cada mês, a partir do mês de início, até você encerrar."
    >
      {isPending && <CircularProgress />}

      {!isPending && !sessao && (
        <Paper sx={{ p: 3 }}>
          <Typography sx={{ mb: 2 }}>Entre com o Google para cadastrar despesas fixas.</Typography>
          <Button variant="contained" onClick={() => void entrarComGoogle()}>
            Entrar com Google
          </Button>
        </Paper>
      )}

      {sessao && (
        <Stack spacing={3}>
          <Paper component="form" onSubmit={(e: FormEvent) => void adicionar(e)} sx={{ p: { xs: 2, sm: 3 } }}>
            <Typography sx={{ fontWeight: 650, fontSize: 17, mb: 2 }}>Nova despesa fixa</Typography>
            <Stack spacing={2}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  label="Descrição"
                  size="small"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  slotProps={{ htmlInput: { maxLength: 100 } }}
                  sx={{ flex: 2 }}
                />
                <TextField
                  label="Valor por mês"
                  size="small"
                  value={valorTexto}
                  onChange={(e) => setValorTexto(e.target.value)}
                  placeholder="1.500,00"
                  error={valorTexto.trim() !== '' && valor === null}
                  helperText={valorTexto.trim() !== '' && valor === null ? 'Use vírgula: 1.500,00' : undefined}
                  slotProps={{
                    htmlInput: { inputMode: 'decimal' },
                    input: { startAdornment: <Box component="span" sx={{ mr: 0.75, color: 'text.secondary' }}>R$</Box> },
                  }}
                  sx={{ flex: 1 }}
                />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  select
                  label="Categoria"
                  size="small"
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value as Categoria)}
                  sx={{ flex: 1 }}
                >
                  {CATEGORIAS.map((c) => (
                    <MenuItem key={c} value={c}>
                      {c}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  type="month"
                  label="Vale a partir de"
                  size="small"
                  value={inicioMes}
                  onChange={(e) => setInicioMes(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ flex: 1 }}
                />
                <Button type="submit" variant="contained" disabled={!formularioValido || enviando} sx={{ flex: 1 }}>
                  {enviando ? 'Adicionando…' : 'Adicionar'}
                </Button>
              </Stack>
            </Stack>
          </Paper>

          {erroAcao && <Alert severity="error">{erroAcao}</Alert>}
          {estado.tipo === 'carregando' && <CircularProgress />}
          {estado.tipo === 'erro' && <Alert severity="error">{estado.mensagem}</Alert>}

          {estado.tipo === 'pronto' && estado.despesas.length === 0 && (
            <Paper sx={{ p: 3 }}>
              <Typography sx={{ fontWeight: 650, mb: 0.5 }}>Nenhuma despesa fixa ainda</Typography>
              <Typography color="text.secondary">
                Comece pelo aluguel ou pelo condomínio. Depois é só salvar os relatórios de cada mês.
              </Typography>
            </Paper>
          )}

          {estado.tipo === 'pronto' && estado.despesas.length > 0 && (
            <Paper sx={{ overflow: 'hidden' }}>
              <Box sx={{ px: { xs: 2, sm: 3 }, py: 2, display: 'flex', alignItems: 'baseline', gap: 2 }}>
                <Typography sx={{ fontWeight: 650, fontSize: 17, flex: 1 }}>Suas despesas</Typography>
                <Typography variant="body2" color="text.secondary">
                  Em andamento:
                </Typography>
                <Typography sx={{ ...dinheiro, fontSize: 15 }}>{formatarBrl(totalDasFixas(ativas))}/mês</Typography>
              </Box>
              <Divider />
              <Stack divider={<Divider />}>
                {estado.despesas.map((d) => (
                  <Box
                    key={d.id}
                    sx={{ px: { xs: 2, sm: 3 }, py: 1.75, display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 }, flexWrap: 'wrap' }}
                  >
                    <Box sx={{ width: 5, height: 30, borderRadius: '2px', bgcolor: CORES_CATEGORIA[d.categoria], flexShrink: 0 }} />
                    <Box sx={{ flex: 1, minWidth: 150 }}>
                      <Typography sx={{ fontWeight: 600 }}>{d.descricao}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {d.categoria}, {d.fimMes === null ? `desde ${nomeDoMes(d.inicioMes)}` : `de ${nomeDoMes(d.inicioMes)} até ${nomeDoMes(d.fimMes)}`}
                      </Typography>
                    </Box>
                    <Typography sx={{ ...dinheiro, fontSize: 15, minWidth: 110, textAlign: 'right' }}>
                      {formatarBrl(d.valor)}
                    </Typography>
                    {d.fimMes === null ? (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          setFimEscolhido(mesAtual() < d.inicioMes ? d.inicioMes : mesAtual());
                          setAEncerrar(d);
                        }}
                      >
                        Encerrar
                      </Button>
                    ) : (
                      <Button
                        size="small"
                        onClick={async () => {
                          setErroAcao('');
                          try {
                            await encerrarDespesaFixa(d.id, null);
                            setEstado((e) =>
                              e.tipo === 'pronto'
                                ? { tipo: 'pronto', despesas: e.despesas.map((x) => (x.id === d.id ? { ...x, fimMes: null } : x)) }
                                : e
                            );
                          } catch {
                            setErroAcao('Não foi possível reativar agora.');
                          }
                        }}
                      >
                        Reativar
                      </Button>
                    )}
                    <IconButton aria-label={`Apagar ${d.descricao}`} onClick={() => void apagar(d)}>
                      <DeleteOutlineIcon />
                    </IconButton>
                  </Box>
                ))}
              </Stack>
              <Divider />
              <Typography variant="body2" color="text.secondary" sx={{ px: { xs: 2, sm: 3 }, py: 1.5 }}>
                O valor mudou (reajuste de aluguel, por exemplo)? Encerre esta despesa e cadastre uma
                nova a partir do mês da mudança. Assim os meses antigos continuam corretos.
              </Typography>
            </Paper>
          )}
        </Stack>
      )}

      <Dialog open={aEncerrar !== null} onClose={() => setAEncerrar(null)} fullWidth maxWidth="xs">
        <DialogTitle>Encerrar {aEncerrar?.descricao}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Escolha o último mês em que esta despesa vale. Nos meses seguintes ela deixa de aparecer.
          </Typography>
          <TextField
            type="month"
            label="Último mês"
            size="small"
            fullWidth
            value={fimEscolhido}
            onChange={(e) => setFimEscolhido(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAEncerrar(null)}>Cancelar</Button>
          <Button
            variant="contained"
            onClick={() => void confirmarEncerramento()}
            disabled={!MES_VALIDO.test(fimEscolhido) || (aEncerrar !== null && fimEscolhido < aEncerrar.inicioMes)}
          >
            Encerrar
          </Button>
        </DialogActions>
      </Dialog>
    </AreaDaTela>
  );
}
