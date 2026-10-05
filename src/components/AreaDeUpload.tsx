import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { filtrarArquivos } from '../lib/arquivo';
import { cores } from '../theme/theme';

export function AreaDeUpload({
  onArquivosEscolhidos,
  compacta = false,
}: {
  onArquivosEscolhidos: (arquivos: File[]) => void;
  /** Versão enxuta para o painel, onde o envio é um atalho e não o assunto da tela. */
  compacta?: boolean;
}) {
  const referenciaDoInput = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);

  function receber(lista: FileList | null) {
    if (!lista || lista.length === 0) return;

    const { validos } = filtrarArquivos(Array.from(lista));
    if (validos.length > 0) onArquivosEscolhidos(validos);
  }

  function aoSoltar(evento: DragEvent<HTMLDivElement>) {
    evento.preventDefault();
    setArrastando(false);
    receber(evento.dataTransfer.files);
  }

  return (
    <Paper
      onDragOver={(evento) => {
        evento.preventDefault();
        setArrastando(true);
      }}
      onDragLeave={() => setArrastando(false)}
      onDrop={aoSoltar}
      sx={{
        p: compacta ? 2 : { xs: 2.5, md: 3.5 },
        borderStyle: 'dashed',
        borderWidth: 1.5,
        borderColor: arrastando ? 'primary.main' : cores.marcaSuave,
        borderRadius: '12px',
        // Ao arrastar, o papel ganha o amarelo do marca-texto.
        bgcolor: arrastando ? cores.marcaTexto : 'background.paper',
        transition: 'background-color 120ms, border-color 120ms',
      }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={{ xs: 2, sm: 3 }}
        sx={{ alignItems: { xs: 'stretch', sm: 'center' } }}
      >
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flex: 1, minWidth: 0 }}>
          <Box
            sx={{
              width: compacta ? 40 : 48,
              height: compacta ? 40 : 48,
              borderRadius: '10px',
              bgcolor: arrastando ? 'background.paper' : cores.marcaClara,
              color: 'primary.main',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <UploadFileOutlinedIcon />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 650, fontSize: 17, lineHeight: 1.25 }}>
              {arrastando ? 'Pode soltar' : 'Arraste as faturas aqui'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
              PDF ou CSV, até 10 MB cada. Pode enviar várias de uma vez.
            </Typography>
          </Box>
        </Stack>

        <input
          ref={referenciaDoInput}
          type="file"
          accept=".pdf,.csv,application/pdf,text/csv"
          multiple
          hidden
          onChange={(evento) => {
            receber(evento.target.files);
            evento.target.value = '';
          }}
        />

        <Button
          variant="contained"
          size={compacta ? 'medium' : 'large'}
          onClick={() => referenciaDoInput.current?.click()}
          sx={{ px: compacta ? 2.5 : 3.5, py: compacta ? 0.9 : 1.4, flexShrink: 0 }}
        >
          Escolher arquivos
        </Button>
      </Stack>
    </Paper>
  );
}
