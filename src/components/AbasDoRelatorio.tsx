import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';

import {
  idDaAba,
  idDoPainel,
  type AbaDoRelatorio,
  type ItemDaAba,
} from '../lib/abasDoRelatorio';
import { cores } from '../theme/theme';

/**
 * Abas do relatório. A aberta muda só a cor do nome (verde da marca); cada aba diz em uma
 * linha o que tem dentro. Ficam presas no topo ao rolar e somem na impressão (lá saem todas
 * as partes, uma depois da outra).
 */
export function AbasDoRelatorio({
  itens,
  aba,
  onTrocar,
}: {
  itens: ItemDaAba[];
  aba: AbaDoRelatorio;
  onTrocar: (aba: AbaDoRelatorio) => void;
}) {
  return (
    <Box
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: (t) => t.zIndex.appBar - 1,
        bgcolor: 'background.default',
        borderBottom: `1px solid ${cores.linha}`,
        mb: 3,
        '@media print': { display: 'none' },
      }}
    >
      <Tabs
        value={aba}
        onChange={(_, nova: AbaDoRelatorio) => onTrocar(nova)}
        variant="scrollable"
        scrollButtons={false}
        aria-label="Partes do relatório"
        slotProps={{ indicator: { sx: { display: 'none' } } }}
        sx={{ minHeight: 0, '& .MuiTabs-flexContainer': { gap: { xs: 2.5, sm: 4 } } }}
      >
        {itens.map((item) => (
          <Tab
            key={item.aba}
            value={item.aba}
            id={idDaAba(item.aba)}
            aria-controls={idDoPainel(item.aba)}
            disableRipple
            label={
              <Box sx={{ textAlign: 'left' }}>
                <Box
                  component="span"
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.75,
                    fontSize: 16,
                    fontWeight: 650,
                  }}
                >
                  {item.rotulo}
                  {item.aviso && (
                    <Box
                      component="span"
                      title={item.aviso}
                      aria-label={item.aviso}
                      sx={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        bgcolor: 'warning.main',
                      }}
                    />
                  )}
                </Box>
                <Box
                  component="span"
                  sx={{
                    display: 'block',
                    fontSize: 12.5,
                    fontWeight: 500,
                    color: 'text.secondary',
                  }}
                >
                  {item.resumo}
                </Box>
              </Box>
            }
            sx={{
              minWidth: 0,
              minHeight: 0,
              px: 0,
              pt: 1.25,
              pb: 1.25,
              alignItems: 'flex-start',
              textTransform: 'none',
              color: 'text.secondary',
              '&.Mui-selected': { color: 'primary.main' },
              '&:hover': { color: 'text.primary' },
              '&.Mui-selected:hover': { color: 'primary.main' },
              '&.Mui-focusVisible': {
                outline: `2px solid ${cores.marca}`,
                outlineOffset: 2,
                borderRadius: '4px',
              },
            }}
          />
        ))}
      </Tabs>
    </Box>
  );
}
