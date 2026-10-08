import { useState } from 'react';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined';
import RemoveIcon from '@mui/icons-material/Remove';
import WarningAmberIcon from '@mui/icons-material/WarningAmberOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { CORES_CATEGORIA } from '../lib/cores';
import {
  converterValorBr,
  formatarBrl,
  formatarCompetencia,
  formatarPorcentagem,
} from '../lib/formato';
import { MESES_PARA_MEDIA } from '../lib/orcamento';
import type { ComparacaoComMedia, EstadoDaMeta, ItemDoResumo } from '../lib/orcamento';
import { cores, dinheiro } from '../theme/theme';
import type { Categoria } from '../types';

/** Tons por estado. O texto (e o ícone) diz o estado; a cor só reforça. */
const ESTADOS: Record<
  EstadoDaMeta,
  { barra: string; texto: string; rotulo: string; Icone: typeof CheckCircleOutlineIcon }
> = {
  dentro: {
    barra: cores.marca,
    texto: cores.marca,
    rotulo: 'Dentro da meta',
    Icone: CheckCircleOutlineIcon,
  },
  perto: {
    barra: '#E8A62F',
    texto: '#8A5A00',
    rotulo: 'Perto do limite',
    Icone: WarningAmberIcon,
  },
  acima: {
    barra: '#C8372D',
    texto: '#B42318',
    rotulo: 'Acima da meta',
    Icone: ErrorOutlineIcon,
  },
};

/**
 * Metas e média por categoria, na aba Resumo (só para quem está logado). Cada categoria mostra
 * quanto da meta o mês já consumiu e, quando há 3 meses salvos antes, como está frente à média.
 * A meta é editada ali mesmo e vale do mês em diante, até ser mudada.
 */
export function CartaoOrcamento({
  itens,
  mes,
  haMedia,
  mesesSalvosAntes,
  onDefinirMeta,
  erro,
}: {
  itens: ItemDoResumo[];
  mes: string;
  /** Há 3 meses salvos antes deste: a média existe. */
  haMedia: boolean;
  mesesSalvosAntes: number;
  /** `valor: null` remove a meta daqui em diante. Devolve se gravou. */
  onDefinirMeta: (categoria: Categoria, valor: number | null) => Promise<boolean>;
  erro: boolean;
}) {
  const [editando, setEditando] = useState<Categoria | null>(null);
  const nomeDoMes = formatarCompetencia(mes) ?? mes;

  return (
    <Paper sx={{ p: { xs: 2.5, md: 3 }, mt: 3 }}>
      <Typography sx={{ fontWeight: 700, fontSize: 16 }}>
        Metas e média por categoria
      </Typography>
      <Typography sx={{ fontSize: 14, color: 'text.secondary', mt: 0.5 }}>
        {haMedia
          ? `A média considera os ${MESES_PARA_MEDIA} meses salvos antes de ${nomeDoMes}.`
          : `A média aparece a partir do 4º mês salvo. Antes de ${nomeDoMes}, você tem ${mesesSalvosAntes} de ${MESES_PARA_MEDIA}.`}
      </Typography>

      {erro && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          Não foi possível falar com o servidor agora. Tente de novo em instantes.
        </Alert>
      )}

      <Box component="ul" sx={{ listStyle: 'none', m: 0, mt: 1.5, p: 0 }}>
        {itens.map((item) => (
          <Linha
            key={item.categoria}
            item={item}
            nomeDoMes={nomeDoMes}
            editando={editando === item.categoria}
            onEditar={() => setEditando(item.categoria)}
            onFechar={() => setEditando(null)}
            onDefinirMeta={onDefinirMeta}
          />
        ))}
      </Box>
    </Paper>
  );
}

function Linha({
  item,
  nomeDoMes,
  editando,
  onEditar,
  onFechar,
  onDefinirMeta,
}: {
  item: ItemDoResumo;
  nomeDoMes: string;
  editando: boolean;
  onEditar: () => void;
  onFechar: () => void;
  onDefinirMeta: (categoria: Categoria, valor: number | null) => Promise<boolean>;
}) {
  const { categoria, gasto, meta, media } = item;
  const estado = meta ? ESTADOS[meta.estado] : null;

  return (
    <Box
      component="li"
      sx={{
        py: 1.75,
        borderTop: `1px solid ${cores.linhaSuave}`,
        '&:first-of-type': { borderTop: 0 },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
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
        <Typography sx={{ fontSize: 15, fontWeight: 600, flex: 1, minWidth: 0 }}>
          {categoria}
        </Typography>
        <Typography sx={{ ...dinheiro, fontSize: 15 }}>{formatarBrl(gasto)}</Typography>
      </Box>

      {meta && estado && !editando && (
        <Box sx={{ mt: 1 }}>
          <Box
            role="progressbar"
            aria-label={`${categoria}: ${formatarPorcentagem(meta.fracao)} da meta`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, Math.round(meta.fracao * 100))}
            aria-valuetext={`${formatarBrl(gasto)} de ${formatarBrl(meta.meta)}`}
            sx={{
              position: 'relative',
              height: 8,
              borderRadius: '4px',
              bgcolor: cores.linhaSuave,
              overflow: 'hidden',
            }}
          >
            <Box
              sx={{
                height: '100%',
                width: `${Math.min(100, meta.fracao * 100)}%`,
                bgcolor: estado.barra,
                borderRadius: '4px',
                transformOrigin: 'left',
                animation: 'fc-crescer 700ms cubic-bezier(.3,.7,.2,1) backwards',
              }}
            />
            {/* Marca de 80%: onde o gasto passa a ser "perto". */}
            <Box
              aria-hidden
              sx={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: '80%',
                width: '1.5px',
                bgcolor: 'rgba(255,255,255,.9)',
              }}
            />
          </Box>
          <Box
            sx={{
              mt: 0.75,
              display: 'flex',
              flexWrap: 'wrap',
              columnGap: 1.5,
              rowGap: 0.25,
              alignItems: 'center',
            }}
          >
            <Typography
              sx={{ ...dinheiro, fontSize: 13, fontWeight: 500, color: 'text.secondary' }}
            >
              {formatarBrl(gasto)} de {formatarBrl(meta.meta)} ·{' '}
              {formatarPorcentagem(meta.fracao)}
            </Typography>
            <Box
              component="span"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.5,
                fontSize: 13,
                fontWeight: 650,
                color: estado.texto,
              }}
            >
              <estado.Icone aria-hidden sx={{ fontSize: 16 }} />
              {estado.rotulo}
              <Box component="span" sx={{ fontWeight: 500 }}>
                {meta.estado === 'acima'
                  ? `, ${formatarBrl(-meta.restante)} a mais`
                  : `, faltam ${formatarBrl(meta.restante)}`}
              </Box>
            </Box>
          </Box>
        </Box>
      )}

      {media && !editando && <LinhaDaMedia media={media} />}

      {editando ? (
        <EditorDaMeta
          categoria={categoria}
          nomeDoMes={nomeDoMes}
          metaAtual={meta?.meta}
          onDefinirMeta={onDefinirMeta}
          onFechar={onFechar}
        />
      ) : (
        <Box sx={{ mt: 0.5, '@media print': { display: 'none' } }}>
          <Button
            size="small"
            onClick={onEditar}
            aria-label={`${meta ? 'Editar' : 'Definir'} meta de ${categoria}`}
            sx={{
              px: 0,
              minWidth: 0,
              fontWeight: 600,
              color: meta ? 'text.secondary' : 'primary.main',
            }}
          >
            {meta ? 'Editar meta' : 'Definir meta'}
          </Button>
        </Box>
      )}
    </Box>
  );
}

function LinhaDaMedia({ media }: { media: ComparacaoComMedia }) {
  const { sentido, fracao } = media;
  const Icone =
    sentido === 'acima'
      ? ArrowUpwardIcon
      : sentido === 'abaixo'
        ? ArrowDownwardIcon
        : RemoveIcon;
  const cor =
    sentido === 'acima'
      ? '#B42318'
      : sentido === 'abaixo'
        ? cores.positivo
        : 'text.secondary';

  const quanto =
    sentido === 'na-media'
      ? 'Na média'
      : fracao === null
        ? `${formatarBrl(Math.abs(media.delta))} acima da média`
        : `${formatarPorcentagem(Math.abs(fracao))} ${sentido === 'acima' ? 'acima' : 'abaixo'} da média`;

  return (
    <Typography
      sx={{
        mt: 0.75,
        fontSize: 13,
        color: cor,
        fontWeight: 600,
        display: 'flex',
        alignItems: 'center',
        gap: 0.5,
        flexWrap: 'wrap',
      }}
    >
      <Icone aria-hidden sx={{ fontSize: 16 }} />
      {quanto}
      <Box
        component="span"
        sx={{ ...dinheiro, fontSize: 12.5, color: 'text.secondary', fontWeight: 500 }}
      >
        (média {formatarBrl(media.media)})
      </Box>
    </Typography>
  );
}

function EditorDaMeta({
  categoria,
  nomeDoMes,
  metaAtual,
  onDefinirMeta,
  onFechar,
}: {
  categoria: Categoria;
  nomeDoMes: string;
  metaAtual: number | undefined;
  onDefinirMeta: (categoria: Categoria, valor: number | null) => Promise<boolean>;
  onFechar: () => void;
}) {
  const [texto, setTexto] = useState(
    metaAtual !== undefined ? metaAtual.toFixed(2).replace('.', ',') : ''
  );
  const [problema, setProblema] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);

  async function gravar(valor: number | null) {
    setGravando(true);
    const ok = await onDefinirMeta(categoria, valor);
    setGravando(false);
    if (ok) onFechar();
  }

  function salvar() {
    const valor = converterValorBr(texto);
    if (valor === null || valor <= 0) {
      setProblema('Informe um valor maior que zero.');
      return;
    }
    void gravar(valor);
  }

  return (
    <Box
      component="form"
      onSubmit={(e) => {
        e.preventDefault();
        salvar();
      }}
      sx={{ mt: 1.25 }}
    >
      <TextField
        autoFocus
        size="small"
        label={`Meta de ${categoria}`}
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setProblema(null);
        }}
        error={problema !== null}
        helperText={problema ?? `Vale de ${nomeDoMes} em diante, até você mudar.`}
        slotProps={{
          htmlInput: { inputMode: 'decimal', sx: dinheiro },
          input: { startAdornment: <InputAdornment position="start">R$</InputAdornment> },
        }}
        sx={{ width: '100%', maxWidth: 280 }}
      />
      <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <Button type="submit" size="small" variant="contained" disabled={gravando}>
          Salvar meta
        </Button>
        <Button size="small" onClick={onFechar} disabled={gravando}>
          Cancelar
        </Button>
        {metaAtual !== undefined && (
          <Button
            size="small"
            color="error"
            onClick={() => void gravar(null)}
            disabled={gravando}
          >
            Remover meta
          </Button>
        )}
      </Box>
    </Box>
  );
}
