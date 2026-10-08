import { useEffect, useMemo, useState } from 'react';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmberOutlined';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';

import { CORES_CATEGORIA } from '../lib/cores';
import { formatarBrl, formatarCompetencia, formatarPorcentagem } from '../lib/formato';
import { mediaDosTresMesesAnteriores, montarResumo, placarDoMes } from '../lib/orcamento';
import type { MetasDoMes } from '../lib/orcamento';
import { listarMetas } from '../lib/orcamentoApi';
import { cores, dinheiro } from '../theme/theme';
import type { MesAgregado } from '../lib/comparacao';
import type { Categoria } from '../types';

function Marcador({ categoria }: { categoria: Categoria }) {
  return (
    <Box
      aria-hidden
      sx={{
        width: 10,
        height: 10,
        borderRadius: '3px',
        flexShrink: 0,
        bgcolor: CORES_CATEGORIA[categoria] ?? '#8A8F98',
      }}
    />
  );
}

/**
 * Painel: como o último mês salvo ficou frente às metas e à média dos 3 meses anteriores.
 * As metas são as que valiam naquele mês; sem meta nem média o cartão só convida a definir.
 */
export function ResumoOrcamentoPainel({
  meses,
  ultimo,
}: {
  /** Meses salvos já com as despesas fixas somadas. */
  meses: MesAgregado[];
  ultimo: MesAgregado;
}) {
  const [metas, setMetas] = useState<MetasDoMes | null>(null);

  useEffect(() => {
    let ativo = true;
    setMetas(null);
    listarMetas(ultimo.competencia)
      .then((m) => ativo && setMetas(m))
      .catch(() => ativo && setMetas({}));
    return () => {
      ativo = false;
    };
  }, [ultimo.competencia]);

  const placar = useMemo(() => {
    const medias = mediaDosTresMesesAnteriores(meses, ultimo.competencia);
    return {
      ...placarDoMes(montarResumo(ultimo.porCategoria, metas ?? {}, medias)),
      haMedia: medias !== null,
    };
  }, [meses, ultimo, metas]);

  if (metas === null) return null;

  const nomeDoMes = formatarCompetencia(ultimo.competencia) ?? ultimo.competencia;
  const nada = placar.comMetas === 0 && !placar.haMedia;
  const tudoCerto =
    placar.comMetas > 0 &&
    placar.acimaDaMeta.length === 0 &&
    placar.pertoDaMeta.length === 0;

  return (
    <Paper sx={{ p: { xs: 2.5, md: 3 } }}>
      <Typography sx={{ fontWeight: 700, fontSize: 16 }}>Metas e média</Typography>
      <Typography sx={{ fontSize: 14, color: 'text.secondary', mt: 0.5 }}>
        Como ficou {nomeDoMes}
      </Typography>

      {nada && (
        <Typography sx={{ fontSize: 14, mt: 1.5 }}>
          Defina uma meta por categoria no resumo de um relatório. A comparação com a
          média dos 3 meses anteriores aparece a partir do 4º mês salvo.
        </Typography>
      )}

      <Box
        component="ul"
        sx={{
          listStyle: 'none',
          m: 0,
          mt: nada ? 0 : 1.5,
          p: 0,
          display: 'grid',
          gap: 1.25,
        }}
      >
        {placar.acimaDaMeta.map((c) => (
          <Item key={`meta-${c}`} categoria={c} cor="#B42318" Icone={ErrorOutlineIcon}>
            acima da meta
          </Item>
        ))}
        {placar.pertoDaMeta.map((c) => (
          <Item key={`perto-${c}`} categoria={c} cor="#8A5A00" Icone={WarningAmberIcon}>
            perto do limite da meta
          </Item>
        ))}
        {tudoCerto && (
          <Box
            component="li"
            sx={{
              display: 'flex',
              gap: 0.75,
              alignItems: 'center',
              fontSize: 14,
              color: cores.marca,
              fontWeight: 600,
            }}
          >
            <CheckCircleOutlineIcon aria-hidden sx={{ fontSize: 18 }} />
            Todas as metas dentro do limite
          </Box>
        )}
        {placar.acimaDaMedia.slice(0, 3).map((a) => (
          <Item
            key={`media-${a.categoria}`}
            categoria={a.categoria}
            cor="#B42318"
            Icone={ArrowUpwardIcon}
          >
            {a.fracao === null ? (
              <>
                <Valor>{formatarBrl(a.delta)}</Valor> acima da média
              </>
            ) : (
              <>
                <Valor>{formatarPorcentagem(a.fracao)}</Valor> acima da sua média
              </>
            )}
          </Item>
        ))}
        {placar.haMedia && placar.acimaDaMedia.length === 0 && (
          <Box component="li" sx={{ fontSize: 14, color: 'text.secondary' }}>
            Nenhuma categoria acima da média dos 3 meses anteriores.
          </Box>
        )}
      </Box>
    </Paper>
  );
}

function Valor({ children }: { children: string }) {
  return (
    <Box component="span" sx={dinheiro}>
      {children}
    </Box>
  );
}

function Item({
  categoria,
  cor,
  Icone,
  children,
}: {
  categoria: Categoria;
  cor: string;
  Icone: typeof ErrorOutlineIcon;
  children: React.ReactNode;
}) {
  return (
    <Box
      component="li"
      sx={{ display: 'flex', gap: 1, alignItems: 'center', fontSize: 14 }}
    >
      <Marcador categoria={categoria} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box component="span" sx={{ fontWeight: 650 }}>
          {categoria}
        </Box>{' '}
        <Box component="span" sx={{ color: cor, fontWeight: 600 }}>
          {children}
        </Box>
      </Box>
      <Icone aria-hidden sx={{ fontSize: 18, color: cor, flexShrink: 0 }} />
    </Box>
  );
}
