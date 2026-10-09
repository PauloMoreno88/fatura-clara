import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';

import { rotuloMesCurto } from '../lib/comparacao';
import { formatarBrl, formatarCompetencia } from '../lib/formato';
import { cores, FAMILIA_EXTRATO } from '../theme/theme';
import { visualmenteOculto } from '../theme/a11y';
import type { MesAgregado } from '../lib/comparacao';

/** Espaço reservado acima da barra mais alta, para o valor escrito em cima dela. */
const FOLGA_DO_VALOR = 26;

/**
 * Gasto total por mês, em barras de uma cor só. Os meses em `destacados` ficam
 * na cor da marca.
 *
 * Feito em CSS (e não com uma biblioteca de gráficos): são só barras, e assim
 * elas sempre cabem no cartão, em qualquer largura, sem medir o contêiner. Traz
 * uma tabela escondida para leitores de tela.
 */
export function GraficoMeses({
  meses,
  destacados = [],
  altura = 240,
  legenda,
  mediaMovel,
  onAbrirMes,
  desabilitado = false,
}: {
  meses: Pick<MesAgregado, 'competencia' | 'total'>[];
  destacados?: string[];
  altura?: number;
  /** Texto curto sob o gráfico, quando algo precisa ser explicado. */
  legenda?: string;
  /** Média móvel por mês (mesma ordem de `meses`; `null` = sem média ainda), desenhada sobre as barras. */
  mediaMovel?: (number | null)[];
  /** Na visão anual, cada coluna também abre o relatório do mês. */
  onAbrirMes?: (competencia: string, origem: HTMLElement) => void;
  desabilitado?: boolean;
}) {
  const maior = Math.max(...meses.map((m) => m.total), 1);
  const alturaUtil = altura - FOLGA_DO_VALOR;
  // O espaço entre barras é folga dentro de cada coluna (e não `gap`), para o centro da
  // coluna i ser exatamente (i + 0.5) / n: é onde os pontos da média móvel se apoiam.
  const folga = { xs: 0.375, sm: 0.875 };
  const yDe = (valor: number) => altura - Math.max(0, valor / maior) * alturaUtil;
  const pontos = (mediaMovel ?? [])
    .map((v, i) =>
      v === null ? null : { x: ((i + 0.5) / meses.length) * 100, y: yDe(v), v }
    )
    .filter((p) => p !== null);

  return (
    <>
      {/* Tabela acessível: as barras desenhadas não são lidas por leitores de tela. */}
      <Box component="table" sx={visualmenteOculto}>
        <caption>Gasto total por mês</caption>
        <thead>
          <tr>
            <th>Mês</th>
            <th>Total</th>
            {mediaMovel && <th>Média móvel de 3 meses</th>}
          </tr>
        </thead>
        <tbody>
          {meses.map((m, i) => (
            <tr key={m.competencia}>
              <td>{formatarCompetencia(m.competencia) ?? m.competencia}</td>
              <td>{formatarBrl(m.total)}</td>
              {mediaMovel && (
                <td>{mediaMovel[i] == null ? '—' : formatarBrl(mediaMovel[i])}</td>
              )}
            </tr>
          ))}
        </tbody>
      </Box>

      <Box
        aria-hidden={onAbrirMes ? undefined : true}
        sx={{ overflowX: onAbrirMes ? 'auto' : undefined, pb: onAbrirMes ? 1 : 0 }}
      >
        <Box sx={{ minWidth: onAbrirMes ? meses.length * 48 : 0 }}>
          <Box
            sx={{
              position: 'relative',
              display: 'flex',
              alignItems: 'flex-end',
              height: altura,
              borderBottom: `1px solid ${cores.linha}`,
            }}
          >
            {meses.map((m, i) => {
              const destaque = destacados.includes(m.competencia);
              const h = Math.max(3, (Math.max(m.total, 0) / maior) * alturaUtil);
              const titulo = `${formatarCompetencia(m.competencia) ?? m.competencia}: ${formatarBrl(m.total)}`;
              const estilo = {
                flex: 1,
                minWidth: 0,
                px: folga,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-end',
              } as const;
              const conteudo = (
                <>
                  <Typography
                    component="span"
                    sx={{
                      fontFamily: FAMILIA_EXTRATO,
                      fontSize: 11,
                      lineHeight: 1,
                      color: 'text.primary',
                      mb: 0.75,
                      whiteSpace: 'nowrap',
                      // O valor só aparece quando a barra já chegou na altura dele.
                      animation: `fc-surgir 250ms ease ${i * 60 + 600}ms backwards`,
                    }}
                  >
                    {Math.round(m.total).toLocaleString('pt-BR')}
                  </Typography>
                  <Box
                    className="barra-mes"
                    sx={{
                      width: '100%',
                      height: h,
                      bgcolor: destaque ? cores.marca : cores.marcaSuave,
                      borderRadius: '4px 4px 0 0',
                      transformOrigin: 'bottom',
                      // Sobe do chão em sequência e, se o valor mudar, desliza até o novo tamanho.
                      animation: `fc-subir 700ms cubic-bezier(.3,.7,.2,1) ${i * 60}ms backwards`,
                      transition:
                        'height 500ms cubic-bezier(.3,.7,.2,1), background-color 150ms, filter 150ms',
                    }}
                  />
                </>
              );
              return onAbrirMes ? (
                <ButtonBase
                  key={m.competencia}
                  title={`Abrir ${titulo}`}
                  aria-label={`Abrir relatório de ${titulo}`}
                  disabled={desabilitado}
                  onClick={(event) => onAbrirMes(m.competencia, event.currentTarget)}
                  sx={{
                    ...estilo,
                    height: '100%',
                    borderRadius: '6px 6px 0 0',
                    '&:hover': { bgcolor: cores.marcaClara },
                    '&:hover .barra-mes': { filter: 'brightness(.85)' },
                    '&.Mui-focusVisible': {
                      outline: '2px solid',
                      outlineColor: 'primary.main',
                      outlineOffset: -2,
                    },
                  }}
                >
                  {conteudo}
                </ButtonBase>
              ) : (
                <Box key={m.competencia} title={titulo} sx={estilo}>
                  {conteudo}
                </Box>
              );
            })}
            {pontos.length > 0 && (
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  pointerEvents: 'none',
                  // Entra depois das barras; some junto com as demais animações em "reduzir movimento".
                  animation: 'fc-surgir 400ms ease 900ms backwards',
                }}
              >
                <Box
                  component="svg"
                  viewBox={`0 0 100 ${altura}`}
                  preserveAspectRatio="none"
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    overflow: 'visible',
                  }}
                >
                  <polyline
                    points={pontos.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke={cores.tinta}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </Box>
                {pontos.map((p) => (
                  <Box
                    key={p.x}
                    title={`Média móvel: ${formatarBrl(p.v)}`}
                    sx={{
                      position: 'absolute',
                      left: `${p.x}%`,
                      top: p.y,
                      width: 9,
                      height: 9,
                      transform: 'translate(-50%, -50%)',
                      borderRadius: '50%',
                      bgcolor: 'background.paper',
                      border: `2px solid ${cores.tinta}`,
                    }}
                  />
                ))}
              </Box>
            )}
          </Box>
          <Box sx={{ display: 'flex', mt: 0.75 }}>
            {meses.map((m) => (
              <Typography
                key={m.competencia}
                sx={{
                  flex: 1,
                  minWidth: 0,
                  px: folga,
                  textAlign: 'center',
                  fontSize: 12,
                  color: 'text.secondary',
                  whiteSpace: 'nowrap',
                }}
              >
                {rotuloMesCurto(m.competencia)}
              </Typography>
            ))}
          </Box>
        </Box>
      </Box>

      {legenda && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', mt: 1 }}
        >
          {legenda}
        </Typography>
      )}
    </>
  );
}
