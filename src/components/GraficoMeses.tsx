import Box from '@mui/material/Box';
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
}: {
  meses: MesAgregado[];
  destacados?: string[];
  altura?: number;
  /** Texto curto sob o gráfico, quando algo precisa ser explicado. */
  legenda?: string;
}) {
  const maior = Math.max(...meses.map((m) => m.total), 1);
  const alturaUtil = altura - FOLGA_DO_VALOR;
  const espaco = { xs: 0.75, sm: 1.75 };

  return (
    <>
      {/* Tabela acessível: as barras desenhadas não são lidas por leitores de tela. */}
      <Box component="table" sx={visualmenteOculto}>
        <caption>Gasto total por mês</caption>
        <thead>
          <tr>
            <th>Mês</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {meses.map((m) => (
            <tr key={m.competencia}>
              <td>{formatarCompetencia(m.competencia) ?? m.competencia}</td>
              <td>{formatarBrl(m.total)}</td>
            </tr>
          ))}
        </tbody>
      </Box>

      <Box aria-hidden>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: espaco,
            height: altura,
            borderBottom: `1px solid ${cores.linha}`,
          }}
        >
          {meses.map((m, i) => {
            const destaque = destacados.includes(m.competencia);
            const h = Math.max(3, (Math.max(m.total, 0) / maior) * alturaUtil);
            return (
              <Box
                key={m.competencia}
                title={`${formatarCompetencia(m.competencia) ?? m.competencia}: ${formatarBrl(m.total)}`}
                sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end' }}
              >
                <Typography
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
                  sx={{
                    width: '100%',
                    height: h,
                    bgcolor: destaque ? cores.marca : cores.marcaSuave,
                    borderRadius: '4px 4px 0 0',
                    transformOrigin: 'bottom',
                    // Sobe do chão em sequência e, se o valor mudar, desliza até o novo tamanho.
                    animation: `fc-subir 700ms cubic-bezier(.3,.7,.2,1) ${i * 60}ms backwards`,
                    transition: 'height 500ms cubic-bezier(.3,.7,.2,1), background-color 150ms',
                  }}
                />
              </Box>
            );
          })}
        </Box>
        <Box sx={{ display: 'flex', gap: espaco, mt: 0.75 }}>
          {meses.map((m) => (
            <Typography
              key={m.competencia}
              sx={{ flex: 1, minWidth: 0, textAlign: 'center', fontSize: 12, color: 'text.secondary', whiteSpace: 'nowrap' }}
            >
              {rotuloMesCurto(m.competencia)}
            </Typography>
          ))}
        </Box>
      </Box>

      {legenda && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          {legenda}
        </Typography>
      )}
    </>
  );
}
