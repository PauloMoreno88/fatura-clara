import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { formatarCompetencia } from '../lib/formato';
import { FalhaNoHistorico, moverFatura } from '../lib/historico';

const MES_VALIDO = /^\d{4}-(0[1-9]|1[0-2])$/;

function nomeDoMes(mes: string): string {
  return formatarCompetencia(mes) ?? mes;
}

/**
 * Muda o mês de um registro salvo no mês errado. Avisa antes quando o mês escolhido já tem
 * registro: o histórico guarda um por mês, então mudar substitui o que estiver lá.
 */
export function DialogoMudarMes({
  mes,
  mesesSalvos,
  onFechar,
  onMudado,
}: {
  /** Mês do registro a mudar; `null` = diálogo fechado. */
  mes: string | null;
  mesesSalvos: readonly string[];
  onFechar: () => void;
  onMudado: (novoMes: string) => void;
}) {
  return (
    <Dialog open={mes !== null} onClose={onFechar} fullWidth maxWidth="xs">
      {/* A chave recria o conteúdo a cada abertura, começando do mês atual do registro. */}
      {mes && (
        <ConteudoDoDialogo
          key={mes}
          mes={mes}
          mesesSalvos={mesesSalvos}
          onFechar={onFechar}
          onMudado={onMudado}
        />
      )}
    </Dialog>
  );
}

function ConteudoDoDialogo({
  mes,
  mesesSalvos,
  onFechar,
  onMudado,
}: {
  mes: string;
  mesesSalvos: readonly string[];
  onFechar: () => void;
  onMudado: (novoMes: string) => void;
}) {
  const [novoMes, setNovoMes] = useState(mes);
  const [mudando, setMudando] = useState(false);
  const [erro, setErro] = useState('');

  const valido = MES_VALIDO.test(novoMes) && novoMes !== mes;
  const ocupado = valido && mesesSalvos.includes(novoMes);

  async function mudar() {
    setMudando(true);
    setErro('');
    try {
      await moverFatura(mes, novoMes, ocupado);
      onMudado(novoMes);
    } catch (e) {
      const motivo = e instanceof FalhaNoHistorico ? e.motivo : 'indisponivel';
      setErro(
        motivo === 'mes-ocupado'
          ? `${nomeDoMes(novoMes)} já tem um registro. Feche e abra de novo para ver a lista atualizada.`
          : motivo === 'nao-autenticado'
            ? 'Sua sessão expirou. Entre novamente para mudar o mês.'
            : motivo === 'rede'
              ? 'Sem conexão. Tente de novo.'
              : 'Não foi possível mudar o mês agora. Tente de novo.'
      );
      setMudando(false);
    }
  }

  return (
    <>
      <DialogTitle>Mudar o mês de {nomeDoMes(mes)}</DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 2 }}>
          Os gastos, os ganhos e o que você marcou como pago vão junto para o mês novo.
        </Typography>
        <TextField
          type="month"
          label="Mês correto"
          value={novoMes}
          onChange={(e) => setNovoMes(e.target.value)}
          fullWidth
          autoFocus
          slotProps={{ inputLabel: { shrink: true } }}
        />
        {ocupado && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            Já existe um registro em {nomeDoMes(novoMes)}. Ao mudar, ele será apagado e
            este ficará no lugar.
          </Alert>
        )}
        {erro && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {erro}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onFechar} disabled={mudando}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          color={ocupado ? 'error' : 'primary'}
          onClick={() => void mudar()}
          disabled={!valido || mudando}
        >
          {mudando
            ? 'Mudando…'
            : ocupado
              ? `Substituir ${nomeDoMes(novoMes)}`
              : 'Mudar mês'}
        </Button>
      </DialogActions>
    </>
  );
}
