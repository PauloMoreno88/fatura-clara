import { useEffect, useMemo, useState } from 'react';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import CheckIcon from '@mui/icons-material/Check';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { AreaDeUpload } from '../components/AreaDeUpload';
import { ExtratoExemplo } from '../components/ExtratoExemplo';
import { GraficoMeses } from '../components/GraficoMeses';
import { ResumoOrcamentoPainel } from '../components/ResumoOrcamentoPainel';
import type { DestinoDoSistema } from '../components/LayoutSistema';
import { useSession } from '../lib/authCliente';
import { compararMeses } from '../lib/comparacao';
import type { Variacao } from '../lib/comparacao';
import { CORES_CATEGORIA } from '../lib/cores';
import { somarFixasAosMeses, totalDasFixas } from '../lib/despesasFixas';
import { listarDespesasFixas } from '../lib/despesasFixasApi';
import {
  formatarBrl,
  formatarCompetencia,
  formatarPorcentagem,
  inicialMaiuscula,
} from '../lib/formato';
import { carregarComparacao } from '../lib/historico';
import { useNumeroAnimado } from '../lib/useNumeroAnimado';
import { visualmenteOculto } from '../theme/a11y';
import { cores, dinheiro } from '../theme/theme';
import type { DespesaFixa } from '../lib/despesasFixas';
import type { MesAgregado } from '../lib/comparacao';
import type { Categoria } from '../types';

type Dados =
  | { tipo: 'carregando' }
  | { tipo: 'pronto'; meses: MesAgregado[]; fixas: DespesaFixa[] }
  | { tipo: 'erro' };

const SEM_MESES: MesAgregado[] = [];
const SEM_FIXAS: DespesaFixa[] = [];

// Tons que se leem bem sobre o cartão escuro (o vermelho/verde "de texto" ficam apagados ali).
const SUBIU_NO_ESCURO = '#FFB4A8';
const CAIU_NO_ESCURO = '#8BE3B5';
const SUBIU = '#B42318';

function nomeDoMes(competencia: string): string {
  return formatarCompetencia(competencia) ?? competencia;
}

function tituloDoMes(competencia: string): string {
  return inicialMaiuscula(nomeDoMes(competencia));
}

interface Passo {
  feito: boolean;
  titulo: string;
  texto: string;
  acao?: { rotulo: string; ir: DestinoDoSistema };
}

/**
 * Painel: a tela inicial de quem está logado. Em vez de apresentar o produto,
 * mostra onde a pessoa está: o fechamento do último mês em destaque, a
 * evolução, as despesas fixas e o próximo passo. O envio de uma nova fatura é
 * um atalho enxuto no alto.
 */
export function TelaPainel({
  onArquivosEscolhidos,
  onAbrirMes,
  onNavegar,
}: {
  onArquivosEscolhidos: (arquivos: File[]) => void;
  /** Carrega o mês salvo e abre o relatório. */
  onAbrirMes: (competencia: string, origem?: HTMLElement) => Promise<void>;
  onNavegar: (destino: DestinoDoSistema) => void;
}) {
  const { data: sessao } = useSession();
  const [dados, setDados] = useState<Dados>({ tipo: 'carregando' });
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const [erroAbrir, setErroAbrir] = useState(false);

  useEffect(() => {
    let ativo = true;
    // As despesas fixas são um extra: se falharem, o painel segue só com as faturas.
    Promise.all([
      carregarComparacao(),
      listarDespesasFixas().catch(() => [] as DespesaFixa[]),
    ])
      .then(([meses, fixas]) => ativo && setDados({ tipo: 'pronto', meses, fixas }))
      .catch(() => ativo && setDados({ tipo: 'erro' }));
    return () => {
      ativo = false;
    };
  }, []);

  const meses = dados.tipo === 'pronto' ? dados.meses : SEM_MESES;
  const fixas = dados.tipo === 'pronto' ? dados.fixas : SEM_FIXAS;
  const mesesComFixas = useMemo(() => somarFixasAosMeses(meses, fixas), [meses, fixas]);

  const ultimo = mesesComFixas.at(-1);
  const anterior = mesesComFixas.at(-2);
  const variacao = ultimo && anterior ? compararMeses(anterior, ultimo) : null;
  const fixasAtivas = fixas.filter((f) => f.fimMes === null);

  async function abrir(competencia: string, origem: HTMLElement) {
    setAbrindo(competencia);
    setErroAbrir(false);
    try {
      await onAbrirMes(competencia, origem);
    } catch {
      setErroAbrir(true);
      setAbrindo(null);
    }
  }

  const primeiroNome = sessao?.user.name.split(' ')[0] ?? '';

  const passos: Passo[] = [
    {
      feito: meses.length > 0,
      titulo: 'Analise uma fatura',
      texto: 'Envie o PDF ou CSV na caixa acima. O arquivo é lido no seu navegador.',
    },
    {
      feito: meses.length > 0,
      titulo: 'Salve o relatório no histórico',
      texto: 'Na tela do relatório, use "Salvar no histórico".',
    },
    {
      feito: meses.length >= 2,
      titulo: 'Salve um segundo mês',
      texto: 'Com dois meses salvos você já pode comparar o que mudou.',
    },
    {
      feito: fixas.length > 0,
      titulo: 'Cadastre suas despesas fixas',
      texto: 'Aluguel, condomínio, internet: elas entram sozinhas em cada mês.',
      acao: { rotulo: 'Cadastrar', ir: 'fixas' },
    },
  ];
  const faltaAlgo = passos.some((p) => !p.feito);

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 4 }, width: '100%' }}>
      <Typography
        variant="h1"
        component="h1"
        sx={{ fontSize: { xs: 26, md: 30 }, mb: 0.5 }}
      >
        {primeiroNome ? `Olá, ${primeiroNome}` : 'Painel'}
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2.5 }}>
        {ultimo
          ? `Seu último mês salvo é ${nomeDoMes(ultimo.competencia)}.`
          : 'Envie uma fatura para começar o seu histórico.'}
      </Typography>

      <Box sx={{ mb: 3 }}>
        <AreaDeUpload onArquivosEscolhidos={onArquivosEscolhidos} compacta />
      </Box>

      {dados.tipo === 'erro' && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          Não foi possível carregar o seu histórico agora. Você ainda pode analisar uma
          nova fatura.
        </Alert>
      )}
      {erroAbrir && (
        <Alert severity="error" sx={{ mb: 3 }}>
          Não foi possível abrir esse mês agora.
        </Alert>
      )}

      {dados.tipo === 'carregando' && (
        <Stack spacing={3}>
          <Skeleton variant="rounded" height={230} />
          <Skeleton variant="rounded" height={320} />
        </Stack>
      )}

      {/* --- Ainda sem nada salvo: os passos, ao lado de como fica o resultado --- */}
      {dados.tipo === 'pronto' && !ultimo && (
        <Grid container spacing={3} sx={{ alignItems: 'flex-start' }}>
          <Grid size={{ xs: 12, md: 7 }} sx={{ minWidth: 0 }}>
            <PrimeirosPassos passos={passos} onNavegar={onNavegar} />
          </Grid>
          <Grid size={{ xs: 12, md: 5 }} sx={{ minWidth: 0 }}>
            <ExtratoExemplo />
          </Grid>
        </Grid>
      )}

      {/* --- Com histórico: fechamento do mês em destaque ---------------------- */}
      {dados.tipo === 'pronto' && ultimo && (
        <Stack spacing={3}>
          <FechamentoDoMes
            ultimo={ultimo}
            anterior={anterior}
            variacao={variacao}
            onComparar={
              mesesComFixas.length >= 2 ? () => onNavegar('comparacao') : undefined
            }
          />

          <Grid container spacing={3} sx={{ alignItems: 'flex-start' }}>
            <Grid size={{ xs: 12, md: 8 }} sx={{ minWidth: 0 }}>
              <Evolucao
                meses={mesesComFixas}
                ultimo={ultimo}
                temFixas={fixas.length > 0}
                abrindo={abrindo}
                onAbrir={(c, origem) => void abrir(c, origem)}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }} sx={{ minWidth: 0 }}>
              <Stack spacing={3}>
                <ResumoOrcamentoPainel meses={mesesComFixas} ultimo={ultimo} />
                <CartaoFixas
                  ativas={fixasAtivas}
                  onGerenciar={() => onNavegar('fixas')}
                />
                {faltaAlgo && (
                  <PrimeirosPassos passos={passos} onNavegar={onNavegar} compacto />
                )}
              </Stack>
            </Grid>
          </Grid>
        </Stack>
      )}
    </Container>
  );
}

// --- Fechamento do mês ----------------------------------------------------------

function FechamentoDoMes({
  ultimo,
  anterior,
  variacao,
  onComparar,
}: {
  ultimo: MesAgregado;
  anterior: MesAgregado | undefined;
  variacao: Variacao | null;
  onComparar?: () => void;
}) {
  const totalAnimado = useNumeroAnimado(ultimo.total);

  const categorias = (Object.entries(ultimo.porCategoria) as [Categoria, number][])
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  const somaPositiva = categorias.reduce((soma, [, v]) => soma + v, 0);
  const destaque = categorias.slice(0, 6);
  const subiu = (variacao?.delta ?? 0) > 0;

  return (
    <Box
      sx={{
        bgcolor: cores.tinta,
        color: '#fff',
        borderRadius: '14px',
        p: { xs: 2.5, md: 3.5 },
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 5fr) minmax(0, 7fr)' },
        gap: { xs: 3, md: 5 },
        alignItems: 'center',
      }}
    >
      <Box>
        <Typography sx={{ fontSize: 14, opacity: 0.75 }}>Último mês salvo</Typography>
        <Typography
          sx={{ fontSize: 20, fontWeight: 650, letterSpacing: '-0.01em', mt: 0.25 }}
        >
          {tituloDoMes(ultimo.competencia)}
        </Typography>
        <Typography
          sx={{
            ...dinheiro,
            fontSize: { xs: '2.3rem', md: '2.9rem' },
            letterSpacing: '-0.03em',
            lineHeight: 1.05,
            mt: 1.5,
          }}
        >
          {formatarBrl(totalAnimado)}
        </Typography>

        {variacao && anterior && variacao.delta !== 0 && (
          <Box sx={{ mt: 2 }}>
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.75,
                px: 1.25,
                py: 0.5,
                borderRadius: '999px',
                bgcolor: 'rgba(255,255,255,.12)',
                color: subiu ? SUBIU_NO_ESCURO : CAIU_NO_ESCURO,
                fontSize: 14,
                fontWeight: 600,
              }}
            >
              {subiu ? (
                <ArrowUpwardIcon sx={{ fontSize: 16 }} />
              ) : (
                <ArrowDownwardIcon sx={{ fontSize: 16 }} />
              )}
              <Box component="span" sx={visualmenteOculto}>
                {subiu ? 'Subiu' : 'Caiu'}
              </Box>
              {variacao.fracao !== null &&
                `${formatarPorcentagem(Math.abs(variacao.fracao))}, `}
              {formatarBrl(Math.abs(variacao.delta))}
            </Box>
            <Typography
              variant="caption"
              sx={{ display: 'block', mt: 0.75, opacity: 0.7 }}
            >
              em relação a {nomeDoMes(anterior.competencia)}
            </Typography>
          </Box>
        )}

        {onComparar && (
          <Button
            size="small"
            variant="outlined"
            onClick={onComparar}
            sx={{
              mt: 2.5,
              color: '#fff',
              borderColor: 'rgba(255,255,255,.4)',
              '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,.08)' },
            }}
          >
            Comparar meses
          </Button>
        )}
      </Box>

      {/* Composição: a mesma ideia do extrato da página inicial, agora com os seus números.
          O contêiner mede a si mesmo: a legenda só vai para duas colunas se couber. */}
      <Box sx={{ containerType: 'inline-size', minWidth: 0 }}>
        <Typography sx={{ fontSize: 14, opacity: 0.75, mb: 1.25 }}>
          Onde foi o dinheiro
        </Typography>
        <Box
          aria-hidden
          sx={{
            display: 'flex',
            height: 14,
            borderRadius: '7px',
            overflow: 'hidden',
            gap: '2px',
          }}
        >
          {categorias.map(([categoria, valor], i) => (
            <Box
              key={categoria}
              title={`${categoria}: ${formatarBrl(valor)}`}
              sx={{
                bgcolor: CORES_CATEGORIA[categoria],
                width: `${(valor / somaPositiva) * 100}%`,
                transformOrigin: 'left',
                animation: `fc-crescer 700ms cubic-bezier(.3,.7,.2,1) ${i * 70}ms backwards`,
              }}
            />
          ))}
        </Box>
        <Box
          component="ul"
          sx={{
            listStyle: 'none',
            m: 0,
            mt: 2,
            p: 0,
            display: 'grid',
            gridTemplateColumns: '1fr',
            columnGap: 4,
            rowGap: 1.1,
            '@container (min-width: 520px)': { gridTemplateColumns: '1fr 1fr' },
          }}
        >
          {destaque.map(([categoria, valor]) => (
            <Box
              component="li"
              key={categoria}
              sx={{ display: 'flex', alignItems: 'baseline', gap: 1.25 }}
            >
              <Box
                aria-hidden
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: '3px',
                  bgcolor: CORES_CATEGORIA[categoria],
                  flexShrink: 0,
                  alignSelf: 'center',
                }}
              />
              <Typography sx={{ flex: 1, minWidth: 0, fontSize: 15 }} noWrap>
                {categoria}
              </Typography>
              <Typography sx={{ ...dinheiro, fontSize: 14, fontWeight: 500 }}>
                {formatarBrl(valor)}
              </Typography>
              <Typography
                sx={{
                  ...dinheiro,
                  fontSize: 12.5,
                  fontWeight: 400,
                  opacity: 0.6,
                  width: '3.2ch',
                  textAlign: 'right',
                }}
              >
                {formatarPorcentagem(valor / somaPositiva)}
              </Typography>
            </Box>
          ))}
        </Box>
        {categorias.length > destaque.length && (
          <Typography
            variant="caption"
            sx={{ display: 'block', mt: 1.25, opacity: 0.65 }}
          >
            e mais {categorias.length - destaque.length}{' '}
            {categorias.length - destaque.length === 1 ? 'categoria' : 'categorias'}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

// --- Evolução e lista de meses --------------------------------------------------

function Evolucao({
  meses,
  ultimo,
  temFixas,
  abrindo,
  onAbrir,
}: {
  meses: MesAgregado[];
  ultimo: MesAgregado;
  temFixas: boolean;
  abrindo: string | null;
  onAbrir: (competencia: string, origem: HTMLElement) => void;
}) {
  const recentes = [...meses].reverse().slice(0, 6);

  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Box sx={{ px: { xs: 2, sm: 3 }, pt: 2.5, pb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5, mb: 1 }}>
          <Typography sx={{ fontWeight: 650, fontSize: 17, flex: 1 }}>
            Evolução
          </Typography>
          {temFixas && (
            <Typography variant="caption" color="text.secondary">
              Inclui despesas fixas
            </Typography>
          )}
        </Box>
        <GraficoMeses
          meses={meses.slice(-6)}
          destacados={[ultimo.competencia]}
          altura={190}
        />
      </Box>
      <Divider />
      <Stack divider={<Divider />}>
        {recentes.map((m, i) => {
          const mesAnterior = recentes[i + 1];
          const fracao =
            mesAnterior && mesAnterior.total !== 0
              ? (m.total - mesAnterior.total) / Math.abs(mesAnterior.total)
              : null;
          return (
            <Box
              key={m.competencia}
              sx={{
                px: { xs: 2, sm: 3 },
                py: 1.4,
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 2 },
                flexWrap: 'wrap',
              }}
            >
              <Typography sx={{ fontWeight: 600, flex: 1, minWidth: 120 }}>
                {tituloDoMes(m.competencia)}
              </Typography>
              <Box sx={{ width: 74, display: 'flex', justifyContent: 'flex-end' }}>
                {fracao !== null && fracao !== 0 && <MudancaNaLinha fracao={fracao} />}
              </Box>
              <Typography
                sx={{ ...dinheiro, fontSize: 15, minWidth: 108, textAlign: 'right' }}
              >
                {formatarBrl(m.total)}
              </Typography>
              <Button
                size="small"
                variant="outlined"
                disabled={abrindo !== null}
                onClick={(event) => onAbrir(m.competencia, event.currentTarget)}
              >
                {abrindo === m.competencia ? 'Abrindo…' : 'Abrir'}
              </Button>
            </Box>
          );
        })}
      </Stack>
    </Paper>
  );
}

/** Seta + porcentagem; o texto escondido garante que o sentido não dependa só da cor/ícone. */
function MudancaNaLinha({ fracao }: { fracao: number }) {
  const subiu = fracao > 0;
  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.25,
        ...dinheiro,
        fontSize: 12.5,
        fontWeight: 500,
        color: subiu ? SUBIU : 'secondary.main',
      }}
    >
      {subiu ? (
        <ArrowUpwardIcon sx={{ fontSize: 14 }} />
      ) : (
        <ArrowDownwardIcon sx={{ fontSize: 14 }} />
      )}
      <Box component="span" sx={visualmenteOculto}>
        {subiu ? 'Subiu' : 'Caiu'}
      </Box>
      {formatarPorcentagem(Math.abs(fracao))}
    </Box>
  );
}

// --- Despesas fixas -------------------------------------------------------------

function CartaoFixas({
  ativas,
  onGerenciar,
}: {
  ativas: DespesaFixa[];
  onGerenciar: () => void;
}) {
  return (
    <Paper sx={{ p: { xs: 2, sm: 3 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
        <Typography sx={{ fontWeight: 650, fontSize: 17, flex: 1 }}>
          Despesas fixas
        </Typography>
        <Button size="small" onClick={onGerenciar} sx={{ mr: -1 }}>
          {ativas.length === 0 ? 'Cadastrar' : 'Gerenciar'}
        </Button>
      </Box>
      {ativas.length === 0 ? (
        <Typography color="text.secondary" variant="body2">
          Cadastre o que se repete todo mês e ele entra sozinho em cada relatório.
        </Typography>
      ) : (
        <>
          <Typography sx={{ ...dinheiro, fontSize: 22, letterSpacing: '-0.02em' }}>
            {formatarBrl(totalDasFixas(ativas))}
            <Box
              component="span"
              sx={{
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 400,
                color: 'text.secondary',
                ml: 0.75,
              }}
            >
              por mês
            </Box>
          </Typography>
          <Stack spacing={0.75} sx={{ mt: 1.5 }}>
            {ativas.slice(0, 4).map((f) => (
              <Box key={f.id} sx={{ display: 'flex', gap: 1.25, alignItems: 'baseline' }}>
                <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }} noWrap>
                  {f.descricao}
                </Typography>
                <Typography sx={{ ...dinheiro, fontSize: 13, fontWeight: 500 }}>
                  {formatarBrl(f.valor)}
                </Typography>
              </Box>
            ))}
            {ativas.length > 4 && (
              <Typography variant="caption" color="text.secondary">
                e mais {ativas.length - 4}
              </Typography>
            )}
          </Stack>
        </>
      )}
    </Paper>
  );
}

// --- Primeiros passos -----------------------------------------------------------

function PrimeirosPassos({
  passos,
  onNavegar,
  compacto = false,
}: {
  passos: Passo[];
  onNavegar: (destino: DestinoDoSistema) => void;
  /** Versão da coluna lateral: só o que ainda falta fazer. */
  compacto?: boolean;
}) {
  const concluidos = passos.filter((p) => p.feito).length;
  const lista = compacto ? passos.filter((p) => !p.feito) : passos;

  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Box
        sx={{
          px: { xs: 2, sm: 3 },
          py: 2,
          display: 'flex',
          alignItems: 'baseline',
          gap: 2,
        }}
      >
        <Typography sx={{ fontWeight: 650, fontSize: 17, flex: 1 }}>
          {compacto ? 'Para fazer' : 'Primeiros passos'}
        </Typography>
        <Typography
          sx={{ ...dinheiro, fontSize: 13, fontWeight: 500, color: 'text.secondary' }}
        >
          {concluidos} de {passos.length}
        </Typography>
      </Box>
      <Box aria-hidden sx={{ height: 3, bgcolor: cores.linhaSuave }}>
        <Box
          sx={{
            height: '100%',
            width: `${(concluidos / passos.length) * 100}%`,
            bgcolor: cores.marca,
            transition: 'width 500ms cubic-bezier(.3,.7,.2,1)',
          }}
        />
      </Box>
      <Stack divider={<Divider />}>
        {lista.map((p) => (
          <Box
            key={p.titulo}
            sx={{
              px: { xs: 2, sm: 3 },
              py: 1.75,
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              flexWrap: 'wrap',
            }}
          >
            <Box
              aria-hidden
              sx={{
                width: 22,
                height: 22,
                borderRadius: '50%',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: p.feito ? 'primary.main' : 'transparent',
                border: p.feito ? 'none' : `2px solid ${cores.linha}`,
                color: '#fff',
              }}
            >
              {p.feito && <CheckIcon sx={{ fontSize: 15 }} />}
            </Box>
            <Box sx={{ flex: 1, minWidth: 160 }}>
              <Typography
                sx={{
                  fontWeight: 600,
                  color: p.feito ? 'text.secondary' : 'text.primary',
                  textDecoration: p.feito ? 'line-through' : 'none',
                }}
              >
                {p.titulo}
              </Typography>
              {!p.feito && (
                <Typography variant="body2" color="text.secondary">
                  {p.texto}
                </Typography>
              )}
            </Box>
            {!p.feito && p.acao && (
              <Button
                size="small"
                variant="outlined"
                onClick={() => onNavegar(p.acao!.ir)}
              >
                {p.acao.rotulo}
              </Button>
            )}
          </Box>
        ))}
      </Stack>
    </Paper>
  );
}
