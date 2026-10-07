import { useEffect, useRef, useState } from 'react';
import NoteAddIcon from '@mui/icons-material/NoteAddOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';

import { GraficoBancos } from './GraficoBancos';
import { filtrarArquivos } from '../lib/arquivo';
import { bancosDoRelatorio, excluirBanco, incluirFaturas } from '../lib/editarRelatorio';
import { formatarBrl } from '../lib/formato';
import { FalhaNaGeracao } from '../lib/gerarRelatorio';
import { dinheiro } from '../theme/theme';
import type { BancoAgregado } from '../lib/agregados';
import type { ResultadoGeracao } from '../lib/gerarRelatorio';
import type { Relatorio } from '../types';

type Aviso = { tipo: 'success' | 'error'; texto: string };

/** O que dizer quando a leitura do arquivo novo falha. O relatório aberto nunca muda nesse caso. */
function mensagemDeFalha(erro: unknown): string {
  const motivo = erro instanceof FalhaNaGeracao ? erro.motivo : 'inesperado';
  switch (motivo) {
    case 'nao-reconhecido':
    case 'sem-transacoes':
      return 'Não reconhecemos esse arquivo como fatura de um banco suportado (Nubank, C6 Bank, Itaú Pão de Açúcar ou Mercado Pago). O relatório continua como estava.';
    case 'arquivo-invalido':
      return 'Esse arquivo não abriu: pode estar corrompido ou protegido por senha. Envie o arquivo original da fatura.';
    case 'limite-atingido':
      return 'Estamos com muita gente agora. Aguarde alguns instantes e tente de novo.';
    case 'verificacao':
      return 'A verificação de segurança não passou desta vez. Tente de novo.';
    case 'servico-indisponivel':
      return 'Não conseguimos conectar ao servidor de categorização. Verifique sua internet e tente de novo.';
    default:
      return 'Não foi possível ler a fatura. O relatório continua como estava. Tente de novo.';
  }
}

function listar(nomes: string[]): string {
  return nomes.length <= 1
    ? (nomes[0] ?? '')
    : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}

/**
 * "Gastos por banco" com as ações sobre as faturas do relatório aberto: adicionar uma fatura
 * esquecida, trocar a fatura de um banco e tirar um banco do relatório. Tudo muda só o
 * relatório na tela; vai para o histórico no "Salvar no histórico", como as outras edições.
 */
export function PainelBancos({
  dados,
  relatorio,
  onAlterar,
  onSemCategoria,
  onAnalisarArquivos,
  filtro,
  onFiltrar,
}: {
  dados: BancoAgregado[];
  /** Item do gráfico que filtra o relatório agora (`null` = sem filtro). */
  filtro: string | null;
  onFiltrar: (banco: string | null) => void;
  /** O relatório como está agora (com as edições da pessoa). */
  relatorio: Relatorio;
  onAlterar: (novo: Relatorio) => void;
  /** Gastos da fatura adicionada que a IA não conseguiu categorizar. */
  onSemCategoria: (ids: string[]) => void;
  /** Lê os arquivos novos (sem as despesas fixas nem as edições). Ausente = sem as ações. */
  onAnalisarArquivos?: (arquivos: File[]) => Promise<ResultadoGeracao>;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  // Qual banco o próximo arquivo troca (indefinido = adicionar).
  const trocarBanco = useRef<string | undefined>(undefined);
  // A leitura leva alguns segundos; ao terminar, junta no relatório como ele estiver então.
  const relatorioAtual = useRef(relatorio);
  useEffect(() => {
    relatorioAtual.current = relatorio;
  }, [relatorio]);

  const [lendo, setLendo] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [bancoAExcluir, setBancoAExcluir] = useState<string | null>(null);

  const bancos = bancosDoRelatorio(relatorio);
  const gastosDoBanco = bancoAExcluir
    ? relatorio.transacoes.filter((t) => t.banco === bancoAExcluir)
    : [];

  function escolherArquivo(banco?: string) {
    trocarBanco.current = banco;
    setAviso(null);
    entrada.current?.click();
  }

  async function receber(lista: FileList | null) {
    const trocar = trocarBanco.current;
    const { validos } = filtrarArquivos(Array.from(lista ?? []));
    if (entrada.current) entrada.current.value = '';
    if (!onAnalisarArquivos) return;
    if (validos.length === 0) {
      setAviso({ tipo: 'error', texto: 'Escolha o arquivo da fatura em PDF ou CSV.' });
      return;
    }

    setLendo(true);
    try {
      const { relatorio: novo, arquivosNaoReconhecidos, idsSemCategoria } = await onAnalisarArquivos(
        trocar ? validos.slice(0, 1) : validos
      );
      const resultado = incluirFaturas(relatorioAtual.current, novo, { trocar });
      if (!resultado.ok) {
        setAviso({
          tipo: 'error',
          texto: `Esse arquivo é da fatura ${listar(resultado.bancosDoArquivo)}, não ${trocar}. Nada foi trocado.`,
        });
        return;
      }

      onAlterar(resultado.relatorio);
      // O aviso e a marca "sem categoria" ficam no relatório, junto dos outros.
      onSemCategoria(idsSemCategoria);
      const partes: string[] = [];
      if (trocar) partes.push(`Fatura ${trocar} trocada.`);
      else {
        if (resultado.adicionados.length > 0)
          partes.push(`Fatura ${listar(resultado.adicionados)} adicionada.`);
        if (resultado.substituidos.length > 0)
          partes.push(
            `A fatura ${listar(resultado.substituidos)} já estava no relatório e foi substituída pela nova.`
          );
      }
      if (arquivosNaoReconhecidos.length > 0)
        partes.push(`Não reconhecemos ${listar(arquivosNaoReconhecidos)}.`);
      setAviso({ tipo: 'success', texto: partes.join(' ') });
    } catch (erro) {
      setAviso({ tipo: 'error', texto: mensagemDeFalha(erro) });
    } finally {
      setLendo(false);
    }
  }

  function confirmarExclusao() {
    if (!bancoAExcluir) return;
    onAlterar(excluirBanco(relatorio, bancoAExcluir));
    setAviso({ tipo: 'success', texto: `${bancoAExcluir} saiu do relatório.` });
    setBancoAExcluir(null);
  }

  return (
    <Paper sx={{ p: 3, alignSelf: 'start' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2.5, mt: -0.75 }}>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 16 }}>Gastos por banco</Typography>
          {dados.length > 1 && (
            <Typography
              sx={{ fontSize: 12.5, color: 'text.secondary', '@media print': { display: 'none' } }}
            >
              {filtro ? 'Toque de novo para ver todos.' : 'Toque num banco para filtrar o relatório.'}
            </Typography>
          )}
        </Box>
        {onAnalisarArquivos && (
          <Button
            size="small"
            startIcon={<NoteAddIcon />}
            onClick={() => escolherArquivo()}
            disabled={lendo}
            sx={{ fontWeight: 600, mr: -1, '@media print': { display: 'none' } }}
          >
            Adicionar fatura
          </Button>
        )}
      </Box>

      {lendo && (
        <Box role="status" sx={{ mb: 2.5 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
            {trocarBanco.current
              ? `Lendo a nova fatura ${trocarBanco.current}…`
              : 'Lendo a fatura…'}
          </Typography>
          <LinearProgress />
        </Box>
      )}

      {aviso && !lendo && (
        <Alert
          severity={aviso.tipo}
          onClose={() => setAviso(null)}
          sx={{ mb: 2.5, '@media print': { display: 'none' } }}
        >
          {aviso.texto}
        </Alert>
      )}

      <GraficoBancos
        dados={dados}
        selecionado={filtro}
        onSelecionar={dados.length > 1 ? onFiltrar : undefined}
        acoes={
          onAnalisarArquivos
            ? {
                bancos,
                onTrocar: escolherArquivo,
                onExcluir: setBancoAExcluir,
                desabilitado: lendo,
              }
            : undefined
        }
      />

      <input
        ref={entrada}
        type="file"
        accept=".pdf,.csv,application/pdf,text/csv"
        multiple
        hidden
        onChange={(e) => void receber(e.target.files)}
      />

      <Dialog
        open={bancoAExcluir !== null}
        onClose={() => setBancoAExcluir(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Tirar {bancoAExcluir} do relatório?</DialogTitle>
        <DialogContent>
          <Typography>
            Saem os {gastosDoBanco.length} gastos dessa fatura, somando{' '}
            <Box component="span" sx={{ ...dinheiro }}>
              {formatarBrl(gastosDoBanco.reduce((soma, t) => soma + t.valor, 0))}
            </Box>
            , junto com o que você mudou neles (categoria, cobrança).
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            Se mudar de ideia, use Adicionar fatura para incluir o arquivo de novo.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBancoAExcluir(null)}>Cancelar</Button>
          <Button color="error" variant="contained" onClick={confirmarExclusao}>
            Tirar do relatório
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
