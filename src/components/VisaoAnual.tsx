import { useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { GraficoMeses } from './GraficoMeses';
import { TagBanco } from './TagBanco';
import { rotuloMesCurto } from '../lib/comparacao';
import { BANCO_AVULSO, identidadeDoBanco } from '../lib/cores';
import { formatarBrl, formatarCompetencia } from '../lib/formato';
import { carregarVisaoAnual, FalhaNoHistorico } from '../lib/historico';
import {
  mediaMovel,
  resumirPeriodo,
  somarFixasAosMesesAnuais,
  totaisPorGrupo,
} from '../lib/visaoAnual';
import { visualmenteOculto } from '../theme/a11y';
import { cores, dinheiro } from '../theme/theme';
import type { DespesaFixa } from '../lib/despesasFixas';
import type { MesAnual, TotalDoGrupo } from '../lib/visaoAnual';

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'pronto'; meses: MesAnual[] }
  | { tipo: 'erro'; mensagem: string };

/**
 * Últimos 12 meses salvos: barras com média móvel de 3 meses, total e média do período, e a
 * comparação por banco e por pessoa. As despesas fixas entram como na comparação por mês.
 */
export function VisaoAnual({
  fixas,
  incluirFixas,
  onAbrirMes,
}: {
  fixas: DespesaFixa[];
  incluirFixas: boolean;
  onAbrirMes: (competencia: string, origem?: HTMLElement) => Promise<void>;
}) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const [erroAbrir, setErroAbrir] = useState('');

  async function abrir(competencia: string, origem: HTMLElement) {
    if (abrindo) return;
    setAbrindo(competencia);
    setErroAbrir('');
    try {
      await onAbrirMes(competencia, origem);
    } catch {
      setErroAbrir('Não foi possível abrir esse mês agora. Tente de novo.');
      setAbrindo(null);
    }
  }

  useEffect(() => {
    let ativo = true;
    carregarVisaoAnual()
      .then((meses) => ativo && setEstado({ tipo: 'pronto', meses }))
      .catch((erro) => {
        if (!ativo) return;
        const motivo = erro instanceof FalhaNoHistorico ? erro.motivo : 'indisponivel';
        setEstado({
          tipo: 'erro',
          mensagem:
            motivo === 'rede'
              ? 'Sem conexão. Tente de novo.'
              : 'Não foi possível carregar a visão anual agora.',
        });
      });
    return () => {
      ativo = false;
    };
  }, []);

  const salvos = estado.tipo === 'pronto' ? estado.meses : null;
  const meses = useMemo(
    () =>
      salvos ? (incluirFixas ? somarFixasAosMesesAnuais(salvos, fixas) : salvos) : [],
    [salvos, fixas, incluirFixas]
  );
  const medias = useMemo(() => mediaMovel(meses.map((m) => m.total)), [meses]);
  const resumo = useMemo(() => resumirPeriodo(meses), [meses]);
  const porBanco = useMemo(() => totaisPorGrupo(meses, 'porBanco'), [meses]);
  const porPessoa = useMemo(() => totaisPorGrupo(meses, 'porPessoa'), [meses]);

  if (estado.tipo === 'carregando') return <CircularProgress />;
  if (estado.tipo === 'erro') return <Alert severity="error">{estado.mensagem}</Alert>;
  if (meses.length === 0) return null;

  const periodo = `${nomeDoMes(meses[0].competencia)} a ${nomeDoMes(meses[meses.length - 1].competencia)}`;

  return (
    <Stack spacing={3}>
      {erroAbrir && <Alert severity="error">{erroAbrir}</Alert>}
      <Paper sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography sx={{ fontWeight: 650, fontSize: 17 }}>
          Últimos {meses.length} meses salvos
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {periodo}
        </Typography>

        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 2, sm: 5 }, mb: 3 }}>
          <Destaque rotulo="Total do período" valor={resumo.total} />
          <Destaque rotulo="Média por mês" valor={resumo.mediaMensal} />
        </Box>

        <GraficoMeses
          meses={meses}
          mediaMovel={medias}
          desabilitado={abrindo !== null}
          onAbrirMes={(mes, origem) => void abrir(mes, origem)}
          legenda={
            abrindo
              ? `Abrindo ${nomeDoMes(abrindo)}…`
              : 'Toque ou clique em uma barra para abrir o relatório do mês.'
          }
        />
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 2,
            mt: 1.5,
            alignItems: 'center',
          }}
        >
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
          >
            <Box
              aria-hidden
              sx={{
                width: 12,
                height: 12,
                borderRadius: '3px',
                bgcolor: cores.marcaSuave,
              }}
            />
            Gasto do mês
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
          >
            <Box
              aria-hidden
              sx={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                border: `2px solid ${cores.tinta}`,
                bgcolor: 'background.paper',
              }}
            />
            Média móvel de 3 meses (aparece a partir do 3º mês)
          </Typography>
        </Box>
      </Paper>

      <ComparacaoPorGrupo
        titulo="Por banco"
        descricao="Quanto cada banco pesou no período, mês a mês."
        grupos={porBanco}
        meses={meses}
        total={resumo.total}
        rotulo={(nome) => <TagBanco banco={nome} avulso={nome === BANCO_AVULSO} />}
        cor={(nome) => identidadeDoBanco(nome).fundo}
      />
      <ComparacaoPorGrupo
        titulo="Por pessoa"
        descricao="Gastos marcados com “cobrar de” aparecem no nome de quem usou o cartão. O resto é seu."
        grupos={porPessoa}
        meses={meses}
        total={resumo.total}
        rotulo={(nome) => <Typography sx={{ fontWeight: 600 }}>{nome}</Typography>}
        cor={() => cores.marca}
      />
    </Stack>
  );
}

function nomeDoMes(competencia: string): string {
  return formatarCompetencia(competencia) ?? competencia;
}

function Destaque({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <Box>
      <Typography variant="body2" color="text.secondary">
        {rotulo}
      </Typography>
      <Typography sx={{ ...dinheiro, fontSize: { xs: 22, sm: 26 } }}>
        {formatarBrl(valor)}
      </Typography>
    </Box>
  );
}

function ComparacaoPorGrupo({
  titulo,
  descricao,
  grupos,
  meses,
  total,
  rotulo,
  cor,
}: {
  titulo: string;
  descricao: string;
  grupos: TotalDoGrupo[];
  meses: MesAnual[];
  total: number;
  rotulo: (nome: string) => React.ReactNode;
  cor: (nome: string) => string;
}) {
  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Box sx={{ p: { xs: 2, sm: 3 }, pb: { xs: 1.5, sm: 2 } }}>
        <Typography sx={{ fontWeight: 650, fontSize: 17 }}>{titulo}</Typography>
        <Typography variant="body2" color="text.secondary">
          {descricao}
        </Typography>
      </Box>

      {/* Tabela acessível: as barrinhas por mês não são lidas por leitores de tela. */}
      <Box component="table" sx={visualmenteOculto}>
        <caption>{titulo}: gasto por mês</caption>
        <thead>
          <tr>
            <th>Nome</th>
            <th>Total</th>
            {meses.map((m) => (
              <th key={m.competencia}>{nomeDoMes(m.competencia)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grupos.map((g) => (
            <tr key={g.nome}>
              <td>{g.nome}</td>
              <td>{formatarBrl(g.total)}</td>
              {g.porMes.map((v, i) => (
                <td key={meses[i].competencia}>{formatarBrl(v)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </Box>

      <Divider />
      <Stack divider={<Divider />}>
        {grupos.map((g) => (
          <LinhaDoGrupo
            key={g.nome}
            grupo={g}
            meses={meses}
            total={total}
            rotulo={rotulo(g.nome)}
            cor={cor(g.nome)}
          />
        ))}
      </Stack>
    </Paper>
  );
}

function LinhaDoGrupo({
  grupo,
  meses,
  total,
  rotulo,
  cor,
}: {
  grupo: TotalDoGrupo;
  meses: MesAnual[];
  total: number;
  rotulo: React.ReactNode;
  cor: string;
}) {
  const maiorMes = Math.max(...grupo.porMes, 1);
  const fracao = total > 0 ? grupo.total / total : 0;

  return (
    <Box sx={{ px: { xs: 2, sm: 3 }, py: 1.75 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Box sx={{ flex: 1, minWidth: 120 }}>{rotulo}</Box>
        <Typography variant="caption" color="text.secondary">
          {Math.round(fracao * 100)}% do período
        </Typography>
        <Typography sx={{ ...dinheiro, fontSize: 14, minWidth: 112, textAlign: 'right' }}>
          {formatarBrl(grupo.total)}
        </Typography>
      </Box>
      <Box
        aria-hidden
        sx={{ display: 'flex', alignItems: 'flex-end', height: 36, mt: 1.25 }}
      >
        {grupo.porMes.map((v, i) => (
          <Box
            key={meses[i].competencia}
            title={`${nomeDoMes(meses[i].competencia)}: ${formatarBrl(v)}`}
            sx={{
              flex: 1,
              minWidth: 0,
              px: { xs: 0.25, sm: 0.5 },
              display: 'flex',
              alignItems: 'flex-end',
              height: '100%',
            }}
          >
            <Box
              sx={{
                width: '100%',
                height: v > 0 ? Math.max(3, (v / maiorMes) * 36) : 2,
                bgcolor: v > 0 ? cor : cores.linhaSuave,
                borderRadius: '2px 2px 0 0',
                transformOrigin: 'bottom',
                animation: `fc-subir 600ms cubic-bezier(.3,.7,.2,1) ${i * 40}ms backwards`,
              }}
            />
          </Box>
        ))}
      </Box>
      <Box aria-hidden sx={{ display: 'flex' }}>
        {meses.map((m, i) => (
          <Typography
            key={m.competencia}
            sx={{
              flex: 1,
              minWidth: 0,
              textAlign: 'center',
              fontSize: 10,
              color: 'text.secondary',
              whiteSpace: 'nowrap',
              // No celular os 12 rótulos não cabem: mostra de dois em dois (sem tirar a coluna do lugar).
              visibility: { xs: i % 2 === 0 ? 'visible' : 'hidden', sm: 'visible' },
            }}
          >
            {rotuloMesCurto(m.competencia)}
          </Typography>
        ))}
      </Box>
    </Box>
  );
}
