import { useState } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';

import type { Transacao } from '../types';

/**
 * Marca um gasto como "outra pessoa usou meu cartão": a pessoa informa quem deve.
 * O gasto passa a aparecer na tabela "Cobrar pessoas". Tudo em memória até salvar o mês.
 */
export function DialogoCobrarPessoa({
  transacao,
  sugestoes,
  onFechar,
  onConfirmar,
}: {
  /** Gasto em edição; `null` = diálogo fechado. */
  transacao: Transacao | null;
  /** Nomes já usados neste relatório. */
  sugestoes: string[];
  onFechar: () => void;
  /** `null` desmarca o gasto. */
  onConfirmar: (id: string, pessoa: string | null) => void;
}) {
  return (
    <Dialog open={transacao !== null} onClose={onFechar} fullWidth maxWidth="xs">
      {/* Remonta ao trocar de gasto, para o campo já abrir com o nome atual. */}
      {transacao && (
        <Formulario
          key={transacao.id}
          transacao={transacao}
          sugestoes={sugestoes}
          onFechar={onFechar}
          onConfirmar={onConfirmar}
        />
      )}
    </Dialog>
  );
}

function Formulario({
  transacao,
  sugestoes,
  onFechar,
  onConfirmar,
}: {
  transacao: Transacao;
  sugestoes: string[];
  onFechar: () => void;
  onConfirmar: (id: string, pessoa: string | null) => void;
}) {
  const [nome, setNome] = useState(transacao.cobrarDe ?? '');
  const [tentou, setTentou] = useState(false);
  const valido = nome.trim().length > 0;

  function confirmar() {
    setTentou(true);
    if (!valido) return;
    onConfirmar(transacao.id, nome.trim().slice(0, 60));
    onFechar();
  }

  return (
    <>
      <DialogTitle>Cobrar de outra pessoa</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2, overflowWrap: 'anywhere' }}>
          Quem usou o cartão em <strong>{transacao.descricao}</strong>?
        </DialogContentText>
        <Autocomplete
          freeSolo
          options={sugestoes}
          inputValue={nome}
          onInputChange={(_, valor) => setNome(valor)}
          renderInput={(params) => (
            <TextField
              {...params}
              autoFocus
              label="Nome da pessoa"
              error={tentou && !valido}
              helperText={tentou && !valido ? 'Informe o nome.' : 'Ex.: Maria'}
            />
          )}
        />
      </DialogContent>
      <DialogActions>
        {transacao.cobrarDe && (
          <Button
            color="inherit"
            onClick={() => {
              onConfirmar(transacao.id, null);
              onFechar();
            }}
            sx={{ mr: 'auto' }}
          >
            Remover cobrança
          </Button>
        )}
        <Button onClick={onFechar}>Cancelar</Button>
        <Button variant="contained" onClick={confirmar}>
          Salvar
        </Button>
      </DialogActions>
    </>
  );
}
