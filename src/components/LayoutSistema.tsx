import { useRef } from 'react';
import type { ReactNode } from 'react';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import CompareArrowsOutlinedIcon from '@mui/icons-material/CompareArrowsOutlined';
import EventRepeatOutlinedIcon from '@mui/icons-material/EventRepeatOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import SpaceDashboardOutlinedIcon from '@mui/icons-material/SpaceDashboardOutlined';
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';

import { BotaoConta } from './BotaoConta';
import { Marca } from './Marca';
import { APP_NOME } from '../constants';
import { filtrarArquivos } from '../lib/arquivo';
import { visualmenteOculto } from '../theme/a11y';
import { cores } from '../theme/theme';

export type DestinoDoSistema = 'painel' | 'historico' | 'comparacao' | 'fixas' | 'futuro';

const ITENS: { destino: DestinoDoSistema; rotulo: string; icone: ReactNode }[] = [
  {
    destino: 'painel',
    rotulo: 'Painel',
    icone: <SpaceDashboardOutlinedIcon fontSize="small" />,
  },
  {
    destino: 'historico',
    rotulo: 'Histórico',
    icone: <HistoryOutlinedIcon fontSize="small" />,
  },
  {
    destino: 'comparacao',
    rotulo: 'Comparar meses',
    icone: <CompareArrowsOutlinedIcon fontSize="small" />,
  },
  {
    destino: 'futuro',
    rotulo: 'Visão futura',
    icone: <TrendingUpOutlinedIcon fontSize="small" />,
  },
  {
    destino: 'fixas',
    rotulo: 'Despesas fixas',
    icone: <EventRepeatOutlinedIcon fontSize="small" />,
  },
];

/**
 * Estrutura da área logada, com cara de sistema: barra lateral fixa no
 * computador (a partir de `lg`, para o conteúdo nunca ficar espremido) e
 * cabeçalho com abas no celular. Sem rodapé de site: o rodapé vira dois links
 * discretos no fim da barra.
 */
export function LayoutSistema({
  children,
  ativo,
  onNavegar,
  onNovaFatura,
  onSair,
}: {
  children: ReactNode;
  /** Qual item do menu está ativo (a tela atual). */
  ativo: DestinoDoSistema | null;
  onNavegar: (destino: DestinoDoSistema) => void;
  /** Arquivos escolhidos no botão "Nova fatura". */
  onNovaFatura: (arquivos: File[]) => void;
  onSair: () => void;
}) {
  const entrada = useRef<HTMLInputElement>(null);

  function receber(lista: FileList | null) {
    if (!lista || lista.length === 0) return;
    const { validos } = filtrarArquivos(Array.from(lista));
    if (validos.length > 0) onNovaFatura(validos);
  }

  const marca = (
    <Link
      href="/"
      underline="none"
      color="inherit"
      aria-label={`${APP_NOME}: ir para o painel`}
      onClick={(e) => {
        e.preventDefault();
        onNavegar('painel');
      }}
      sx={{ display: 'flex', alignItems: 'center', borderRadius: 1 }}
    >
      <Marca altura={30} />
    </Link>
  );

  const novaFatura = (compacto: boolean) => (
    <Button
      variant="contained"
      startIcon={<AddOutlinedIcon />}
      onClick={() => entrada.current?.click()}
      fullWidth={!compacto}
      size={compacto ? 'small' : 'medium'}
      sx={{ fontWeight: 650 }}
    >
      Nova fatura
    </Button>
  );

  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', bgcolor: 'background.default' }}>
      <Box
        component="a"
        href="#conteudo"
        sx={{
          ...visualmenteOculto,
          '&:focus': {
            ...visualmenteOculto,
            position: 'fixed',
            top: 8,
            left: 8,
            width: 'auto',
            height: 'auto',
            clip: 'auto',
            p: 1.5,
            zIndex: (t) => t.zIndex.tooltip,
            bgcolor: 'background.paper',
            borderRadius: 1,
            boxShadow: 2,
          },
        }}
      >
        Pular para o conteúdo
      </Box>

      <input
        ref={entrada}
        type="file"
        accept=".pdf,.csv,application/pdf,text/csv"
        multiple
        hidden
        onChange={(e) => {
          receber(e.target.files);
          e.target.value = '';
        }}
      />

      {/* --- Barra lateral (computador) ----------------------------------- */}
      <Box
        component="aside"
        sx={{
          display: { xs: 'none', lg: 'flex' },
          flexDirection: 'column',
          width: 248,
          flexShrink: 0,
          position: 'sticky',
          top: 0,
          height: '100dvh',
          bgcolor: 'background.paper',
          borderRight: `1px solid ${cores.linha}`,
          p: 2,
          '@media print': { display: 'none' },
        }}
      >
        <Box sx={{ px: 0.5, pt: 0.5, pb: 2.5 }}>{marca}</Box>
        {novaFatura(false)}

        <Box
          component="nav"
          aria-label="Principal"
          sx={{ mt: 2.5, display: 'grid', gap: 0.5 }}
        >
          {ITENS.map((item) => {
            const selecionado = item.destino === ativo;
            return (
              <Box
                component="button"
                key={item.destino}
                type="button"
                onClick={() => onNavegar(item.destino)}
                aria-current={selecionado ? 'page' : undefined}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  width: '100%',
                  px: 1.5,
                  py: 1.1,
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  font: 'inherit',
                  fontSize: 15,
                  fontWeight: selecionado ? 650 : 500,
                  color: selecionado ? 'primary.main' : 'text.primary',
                  bgcolor: selecionado ? cores.marcaClara : 'transparent',
                  // Filete na lateral do item ativo, na cor da marca.
                  boxShadow: selecionado ? `inset 3px 0 0 ${cores.marca}` : 'none',
                  transition: 'background-color 150ms',
                  '&:hover': { bgcolor: selecionado ? cores.marcaClara : cores.papel },
                  '&:focus-visible': {
                    outline: `2px solid ${cores.marca}`,
                    outlineOffset: 2,
                  },
                }}
              >
                {item.icone}
                {item.rotulo}
              </Box>
            );
          })}
        </Box>

        <Box sx={{ flex: 1 }} />

        <BotaoConta larguraTotal onSair={onSair} />
        <Box sx={{ display: 'flex', gap: 2, px: 0.5, pt: 2 }}>
          <Link
            href="/como-funciona.html"
            underline="hover"
            variant="body2"
            color="text.secondary"
          >
            Como funciona
          </Link>
          <Link
            href="/privacidade.html"
            underline="hover"
            variant="body2"
            color="text.secondary"
          >
            Privacidade
          </Link>
        </Box>
      </Box>

      {/* --- Coluna principal --------------------------------------------- */}
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {/* Celular e tablet: logo, nova fatura e conta, com as abas logo abaixo. */}
        <Box
          component="header"
          sx={{
            display: { xs: 'block', lg: 'none' },
            bgcolor: 'background.paper',
            borderBottom: `1px solid ${cores.linha}`,
            '@media print': { display: 'none' },
          }}
        >
          <Box
            sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, height: 58 }}
          >
            {marca}
            <Box sx={{ flex: 1 }} />
            {novaFatura(true)}
            <BotaoConta onSair={onSair} />
          </Box>
          <Tabs
            value={ativo ?? false}
            onChange={(_, destino: DestinoDoSistema) => onNavegar(destino)}
            variant="scrollable"
            scrollButtons={false}
            aria-label="Principal"
            sx={{
              px: 1,
              minHeight: 44,
              '& .MuiTab-root': { minHeight: 44, textTransform: 'none', fontWeight: 600 },
            }}
          >
            {ITENS.map((item) => (
              <Tab key={item.destino} value={item.destino} label={item.rotulo} />
            ))}
          </Tabs>
        </Box>

        <Box component="main" id="conteudo" sx={{ flexGrow: 1, display: 'flex' }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}
