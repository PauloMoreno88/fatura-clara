import { useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { AreaDaTela } from '../components/AreaDaTela';
import { GraficoMeses } from '../components/GraficoMeses';
import { VisaoAnual } from '../components/VisaoAnual';
import { compararMeses } from '../lib/comparacao';
import { CORES_CATEGORIA } from '../lib/cores';
import { formatarBrl, formatarCompetencia, formatarPorcentagem } from '../lib/formato';
import { fixasDoMes, somarFixasAosMeses } from '../lib/despesasFixas';
import { listarDespesasFixas } from '../lib/despesasFixasApi';
import { prepararComparacao } from '../lib/prepararComparacao';
import type { EstadoComparacao } from '../lib/prepararComparacao';
import { MIN_MESES_VISAO_ANUAL } from '../lib/visaoAnual';
import { cores, dinheiro } from '../theme/theme';
import type { DespesaFixa } from '../lib/despesasFixas';
import type { MesAgregado, MudancaCategoria } from '../lib/comparacao';

const COR_SUBIU = '#B42318';
const SEM_MESES: MesAgregado[] = [];

function nomeDoMes(competencia: string): string {
  return formatarCompetencia(competencia) ?? competencia;
}

/** "+R$ 180,00" / "−R$ 50,00": o sinal e a palavra carregam o sentido, não só a cor. */
function formatarDelta(delta: number): string {
  return `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${formatarBrl(Math.abs(delta))}`;
}

export function TelaComparacao({
  inicial,
  onAbrirMes,
}: {
  inicial?: EstadoComparacao;
  onAbrirMes: (competencia: string, origem?: HTMLElement) => Promise<void>;
}) {
  const [estado, setEstado] = useState<EstadoComparacao>(
    inicial ?? { tipo: 'carregando' }
  );
  const [de, setDe] = useState(
    inicial?.tipo === 'pronto' ? (inicial.meses.at(-2)?.competencia ?? '') : ''
  );
  const [para, setPara] = useState(
    inicial?.tipo === 'pronto' ? (inicial.meses.at(-1)?.competencia ?? '') : ''
  );
  const [fixas, setFixas] = useState<DespesaFixa[]>([]);
  const [incluirFixas, setIncluirFixas] = useState(true);
  const [modo, setModo] = useState<'mensal' | 'anual'>('mensal');

  useEffect(() => {
    let ativo = true;
    // As despesas fixas são um extra: se falharem, a comparação segue só com as faturas.
    listarDespesasFixas()
      .then((lista) => ativo && setFixas(lista))
      .catch(() => undefined);
    if (!inicial)
      prepararComparacao().then((resultado) => {
        if (!ativo) return;
        setEstado(resultado);
        if (resultado.tipo !== 'pronto') return;
        const meses = resultado.meses;
        // Por padrão, compara os dois meses mais recentes.
        if (meses.length >= 2) {
          setDe(meses[meses.length - 2].competencia);
          setPara(meses[meses.length - 1].competencia);
        }
      });
    return () => {
      ativo = false;
    };
  }, [inicial]);

  const mesesSalvos = estado.tipo === 'pronto' ? estado.meses : SEM_MESES;
  const mesesExibidos = useMemo(
    () => (incluirFixas ? somarFixasAosMeses(mesesSalvos, fixas) : mesesSalvos),
    [mesesSalvos, fixas, incluirFixas]
  );
  // O interruptor só aparece se alguma despesa fixa de fato vale em algum mês salvo.
  const anualLiberada = mesesSalvos.length >= MIN_MESES_VISAO_ANUAL;
  const fixasEmUso = mesesSalvos.some((m) => fixasDoMes(fixas, m.competencia).length > 0);

  return (
    <AreaDaTela titulo="Comparar meses">
      {estado.tipo === 'pronto' && estado.meses.length >= 2 && (
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={anualLiberada ? modo : 'mensal'}
          onChange={(_, novo) => novo && setModo(novo)}
          aria-label="Tipo de comparação"
          sx={{ mb: 2, display: 'flex', width: 'fit-content' }}
        >
          <ToggleButton value="mensal">Entre dois meses</ToggleButton>
          {/* O span deixa o tooltip aparecer mesmo com o botão desativado. */}
          <Tooltip
            title={
              anualLiberada
                ? ''
                : 'A visão anual fica disponível com pelo menos 3 meses salvos'
            }
          >
            <span>
              <ToggleButton
                value="anual"
                disabled={!anualLiberada}
                sx={{ borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }}
              >
                Visão anual
              </ToggleButton>
            </span>
          </Tooltip>
        </ToggleButtonGroup>
      )}

      {estado.tipo === 'pronto' && estado.meses.length >= 2 && fixasEmUso && (
        <FormControlLabel
          sx={{ mb: 2 }}
          control={
            <Switch
              checked={incluirFixas}
              onChange={(e) => setIncluirFixas(e.target.checked)}
            />
          }
          label="Incluir despesas fixas nos totais"
        />
      )}

      {estado.tipo === 'carregando' && <CircularProgress />}
      {estado.tipo === 'erro' && <Alert severity="error">{estado.mensagem}</Alert>}

      {estado.tipo === 'pronto' && estado.meses.length < 2 && (
        <Paper sx={{ p: 3 }}>
          <Typography sx={{ fontWeight: 650, mb: 0.5 }}>
            {estado.meses.length === 0 ? 'Nenhum mês salvo ainda' : 'Falta mais um mês'}
          </Typography>
          <Typography color="text.secondary">
            Para comparar, salve pelo menos dois meses. Gere o relatório de outra fatura e
            use <strong>Salvar no histórico</strong>.
          </Typography>
        </Paper>
      )}

      {estado.tipo === 'pronto' && anualLiberada && modo === 'anual' && (
        <VisaoAnual fixas={fixas} incluirFixas={incluirFixas} onAbrirMes={onAbrirMes} />
      )}

      {estado.tipo === 'pronto' && estado.meses.length >= 2 && modo === 'mensal' && (
        <Stack spacing={3}>
          <Paper sx={{ p: { xs: 2, sm: 3 } }}>
            <Typography sx={{ fontWeight: 650, fontSize: 17, mb: 2 }}>
              Gasto total por mês
            </Typography>
            <GraficoMeses
              meses={mesesExibidos}
              destacados={[de, para]}
              legenda="Valores em reais. Os dois meses comparados abaixo aparecem em verde-escuro."
            />
          </Paper>

          <MudancasEntreMeses
            meses={mesesExibidos}
            de={de}
            para={para}
            onDe={setDe}
            onPara={setPara}
          />
        </Stack>
      )}
    </AreaDaTela>
  );
}

function MudancasEntreMeses({
  meses,
  de,
  para,
  onDe,
  onPara,
}: {
  meses: MesAgregado[];
  de: string;
  para: string;
  onDe: (c: string) => void;
  onPara: (c: string) => void;
}) {
  const variacao = useMemo(() => {
    const a = meses.find((m) => m.competencia === de);
    const b = meses.find((m) => m.competencia === para);
    return a && b ? compararMeses(a, b) : null;
  }, [meses, de, para]);

  const maiorMudanca = variacao
    ? Math.max(...variacao.categorias.map((c) => Math.abs(c.delta)), 1)
    : 1;

  const seletor = (rotulo: string, valor: string, aoMudar: (c: string) => void) => (
    <TextField
      select
      size="small"
      label={rotulo}
      value={valor}
      onChange={(e) => aoMudar(e.target.value)}
      sx={{ minWidth: 190, flex: 1 }}
    >
      {meses.map((m) => (
        <MenuItem key={m.competencia} value={m.competencia}>
          {nomeDoMes(m.competencia)}
        </MenuItem>
      ))}
    </TextField>
  );

  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Box sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography sx={{ fontWeight: 650, fontSize: 17, mb: 2 }}>O que mudou</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          {seletor('De', de, onDe)}
          {seletor('Para', para, onPara)}
        </Stack>

        {variacao && de === para && (
          <Typography color="text.secondary" sx={{ mt: 2 }}>
            Escolha dois meses diferentes para ver o que mudou.
          </Typography>
        )}

        {variacao && de !== para && (
          <Typography sx={{ mt: 2.5, fontSize: 18, lineHeight: 1.45 }}>
            Em {nomeDoMes(variacao.para.competencia)} você gastou{' '}
            <Box
              component="strong"
              sx={{
                ...dinheiro,
                color: variacao.delta > 0 ? COR_SUBIU : 'secondary.main',
              }}
            >
              {formatarBrl(Math.abs(variacao.delta))}
            </Box>{' '}
            {variacao.delta > 0
              ? 'a mais'
              : variacao.delta < 0
                ? 'a menos'
                : 'o mesmo valor'}{' '}
            do que em {nomeDoMes(variacao.de.competencia)}
            {variacao.fracao !== null &&
              variacao.delta !== 0 &&
              ` (${formatarPorcentagem(Math.abs(variacao.fracao))})`}
            .
          </Typography>
        )}
      </Box>

      {variacao && de !== para && variacao.categorias.length > 0 && (
        <>
          <Divider />
          <Stack divider={<Divider />}>
            {variacao.categorias.map((c) => (
              <LinhaMudanca key={c.categoria} mudanca={c} maior={maiorMudanca} />
            ))}
          </Stack>
        </>
      )}
    </Paper>
  );
}

function LinhaMudanca({ mudanca, maior }: { mudanca: MudancaCategoria; maior: number }) {
  const subiu = mudanca.delta > 0;
  const cor = subiu ? COR_SUBIU : cores.positivo;
  const largura = `${(Math.abs(mudanca.delta) / maior) * 100}%`;

  return (
    <Box sx={{ px: { xs: 2, sm: 3 }, py: 1.75 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Box
          sx={{
            width: 5,
            height: 22,
            borderRadius: '2px',
            bgcolor: CORES_CATEGORIA[mudanca.categoria],
            flexShrink: 0,
          }}
        />
        <Typography sx={{ fontWeight: 600, flex: 1, minWidth: 120 }}>
          {mudanca.categoria}
        </Typography>
        <Typography
          sx={{ ...dinheiro, fontSize: 13, fontWeight: 400, color: 'text.secondary' }}
        >
          {formatarBrl(mudanca.de)} → {formatarBrl(mudanca.para)}
        </Typography>
        <Typography
          sx={{
            ...dinheiro,
            fontSize: 14,
            color: cor,
            minWidth: 112,
            textAlign: 'right',
            ml: 'auto',
          }}
        >
          {formatarDelta(mudanca.delta)}
        </Typography>
      </Box>
      <Box
        aria-hidden
        sx={{
          mt: 1,
          ml: '17px',
          height: 6,
          bgcolor: cores.linhaSuave,
          borderRadius: '3px',
        }}
      >
        <Box
          sx={{
            width: largura,
            height: '100%',
            bgcolor: cor,
            borderRadius: '3px',
            opacity: 0.85,
          }}
        />
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ ml: '17px' }}>
        {subiu ? 'Subiu' : 'Caiu'}
        {mudanca.fracao !== null
          ? ` ${formatarPorcentagem(Math.abs(mudanca.fracao))}`
          : ' (categoria nova neste mês)'}
      </Typography>
    </Box>
  );
}
