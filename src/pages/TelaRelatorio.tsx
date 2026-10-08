import { useEffect, useMemo, useState } from 'react';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutlined';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CreditCardOutlinedIcon from '@mui/icons-material/CreditCardOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import PersonAddAltOutlinedIcon from '@mui/icons-material/PersonAddAltOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlined';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Snackbar from '@mui/material/Snackbar';
import Tooltip from '@mui/material/Tooltip';
import TextField from '@mui/material/TextField';
import FormControlLabel from '@mui/material/FormControlLabel';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { AbasDoRelatorio } from '../components/AbasDoRelatorio';
import { BlocoDoResumo } from '../components/BlocoDoResumo';
import { CartaoOrcamento } from '../components/CartaoOrcamento';
import { CartaoDeGanhos } from '../components/CartaoDeGanhos';
import { DialogoCobrarPessoa } from '../components/DialogoCobrarPessoa';
import { DialogoNovoGasto } from '../components/DialogoNovoGasto';
import { EspacoPublicidade } from '../components/EspacoPublicidade';
import { PainelBancos } from '../components/PainelBancos';
import { DicaDoGasto } from '../components/DicaDoGasto';
import { GraficoRosca } from '../components/GraficoRosca';
import { SalvarNoHistorico } from '../components/SalvarNoHistorico';
import { SeletorCategoria } from '../components/SeletorCategoria';
import { TabelaCobrancas } from '../components/TabelaCobrancas';
import { TabelaPagamentos } from '../components/TabelaPagamentos';
import { TagBanco } from '../components/TagBanco';
import {
  bancosDeFatura,
  faltaPagar,
  calcularAgregados,
  cobrancasPorPessoa,
  filtrarPorBanco,
  ordenarTransacoes,
  podeCobrar,
} from '../lib/agregados';
import { BANCO_AVULSO } from '../lib/cores';
import {
  adicionarGanho,
  adicionarGasto,
  alternarBancoPago,
  alternarCobrancaRecebida,
  alternarGastoPago,
  definirCobrarDe,
  recategorizar,
  removerGanho,
  removerTransacao,
  restaurarTransacao,
} from '../lib/editarRelatorio';
import {
  idDaAba,
  idDoPainel,
  type AbaDoRelatorio,
  type ItemDaAba,
} from '../lib/abasDoRelatorio';
import { exportarExcel } from '../lib/exportarExcel';
import { CORES_CATEGORIA } from '../lib/cores';
import {
  formatarBrl,
  formatarCompetencia,
  formatarDiaMes,
  formatarPorcentagem,
} from '../lib/formato';
import { visualmenteOculto } from '../theme/a11y';
import { comoTransacoes, somarFixasAosMeses } from '../lib/despesasFixas';
import { useSession } from '../lib/authCliente';
import { mesmoConteudo } from '../lib/historico';
import { localDoSeletorDeMes } from '../lib/mesDoRelatorio';
import { aplicarOcultos, podeOcultar } from '../lib/simulacao';
import { useDespesasFixas } from '../lib/useDespesasFixas';
import { useFixasPagas } from '../lib/useFixasPagas';
import { useResumoMensal } from '../lib/useResumoMensal';
import { mediaDosTresMesesAnteriores, mesesSalvosAntes, montarResumo } from '../lib/orcamento';
import { useMesesSalvos, useMetas } from '../lib/useOrcamentos';
import { useNumeroAnimado } from '../lib/useNumeroAnimado';
import { cores, dinheiro } from '../theme/theme';
import type { Agregados, CategoriaAgregada, OrdemTransacao } from '../lib/agregados';
import type { ResultadoGeracao } from '../lib/gerarRelatorio';
import type { Categoria, Relatorio, Transacao } from '../types';

export function TelaRelatorio({
  relatorio,
  arquivosNaoReconhecidos = [],
  semCategoria = [],
  onRecomecar,
  rotuloVoltar = 'Voltar ao início',
  onAlteracoesPendentes,
  onAnalisarArquivos,
}: {
  relatorio: Relatorio;
  arquivosNaoReconhecidos?: string[];
  /** Ids dos gastos que ficaram em "Outros" porque a IA falhou ao categorizá-los. */
  semCategoria?: string[];
  onRecomecar: () => void;
  /** Texto do botão de voltar ('Voltar ao painel' para quem está logado). */
  rotuloVoltar?: string;
  /** Avisa quando passa a haver (ou deixa de haver) alterações que não foram para o histórico. */
  onAlteracoesPendentes?: (pendente: boolean) => void;
  /** Lê faturas novas para juntar a este relatório (adicionar ou trocar a fatura de um banco). */
  onAnalisarArquivos?: (arquivos: File[]) => Promise<ResultadoGeracao>;
}) {
  const theme = useTheme();
  const telaGrande = useMediaQuery(theme.breakpoints.up('md'));

  const [atual, setAtual] = useState<Relatorio>(relatorio);
  const [ordem, setOrdem] = useState<OrdemTransacao>('valor');
  const [dialogoAberto, setDialogoAberto] = useState(false);
  // Gastos que a pessoa oculta para simular a economia. Só em memória, nunca salvo.
  const [ocultos, setOcultos] = useState<ReadonlySet<string>>(new Set());
  const [avisoSemCategoria, setAvisoSemCategoria] = useState(true);
  // Gastos que a IA não conseguiu categorizar (na análise ou ao adicionar uma fatura).
  const [idsSemCategoria, setIdsSemCategoria] = useState<ReadonlySet<string>>(
    () => new Set(semCategoria)
  );
  // Continuam marcados só enquanto estão no relatório e em "Outros": escolher outra categoria
  // (ou apagar o gasto) tira a marca.
  const pendentesDeCategoria = useMemo(
    () =>
      new Set(
        atual.transacoes
          .filter((t) => idsSemCategoria.has(t.id) && t.categoria === 'Outros')
          .map((t) => t.id)
      ),
    [atual.transacoes, idsSemCategoria]
  );
  function marcarSemCategoria(ids: string[]) {
    if (ids.length === 0) return;
    setIdsSemCategoria((atuais) => new Set([...atuais, ...ids]));
    setAvisoSemCategoria(true);
  }
  // Parte do relatório que está aberta. Só na tela; na impressão saem todas.
  const [aba, setAba] = useState<AbaDoRelatorio>('resumo');
  // Item do "Gastos por banco" que filtra o relatório (um banco ou "Manuais e fixas"). Só na tela.
  const [filtroBanco, setFiltroBanco] = useState<string | null>(null);
  // Último gasto apagado, para o "Desfazer".
  const [apagado, setApagado] = useState<{ transacao: Transacao; indice: number } | null>(
    null
  );
  // Gasto cujo "cobrar de" está sendo editado no diálogo.
  const [emCobranca, setEmCobranca] = useState<Transacao | null>(null);

  // Despesas fixas do mês: só para quem está logado e quando o mês da fatura é conhecido.
  // Existem apenas na tela — nunca vão junto no "Salvar no histórico" (a comparação as soma à parte).
  const { despesas: regrasFixas } = useDespesasFixas();
  const [incluirFixas, setIncluirFixas] = useState(true);
  // Quando a fatura não traz o mês, a pessoa escolhe — e a escolha vale para as
  // despesas fixas e para o "Salvar no histórico" (um só seletor, um só mês).
  const [mesEscolhido, setMesEscolhido] = useState('');
  const mesDoRelatorio =
    atual.competencia ??
    (/^\d{4}-(0[1-9]|1[0-2])$/.test(mesEscolhido) ? mesEscolhido : undefined);
  const { data: sessao } = useSession();
  // Resumo em texto do mês. Só existe para mês salvo: aberto do histórico ou logo após salvar.
  const resumoMensal = useResumoMensal({
    mes: relatorio.resumoMensal ? relatorio.competencia : undefined,
    ...relatorio.resumoMensal,
  });
  const localDoSeletor = localDoSeletorDeMes(atual.competencia, !!sessao);
  const faltaEscolherMes = localDoSeletor === 'resumo' && !mesDoRelatorio;
  const fixasDoMes = useMemo(
    () => (mesDoRelatorio ? comoTransacoes(regrasFixas, mesDoRelatorio) : []),
    [regrasFixas, mesDoRelatorio]
  );
  const {
    pagas: fixasPagas,
    alternar: alternarFixaPaga,
    erro: erroFixasPagas,
  } = useFixasPagas(sessao ? mesDoRelatorio : undefined);
  const cobrancas = useMemo(
    () => cobrancasPorPessoa(atual.transacoes),
    [atual.transacoes]
  );

  // Última versão salva no histórico (ou a que abriu a tela). Só quem está logado pode salvar,
  // então só para essa pessoa uma diferença conta como alteração pendente.
  const [ultimoSalvo, setUltimoSalvo] = useState<Relatorio>(relatorio);
  const pendente = useMemo(
    () => !!sessao && !mesmoConteudo(ultimoSalvo, atual),
    [sessao, ultimoSalvo, atual]
  );

  useEffect(() => {
    onAlteracoesPendentes?.(pendente);
  }, [pendente, onAlteracoesPendentes]);
  useEffect(() => () => onAlteracoesPendentes?.(false), [onAlteracoesPendentes]);

  // Fechar ou recarregar a aba: o navegador mostra o próprio aviso.
  useEffect(() => {
    if (!pendente) return;
    const avisar = (evento: BeforeUnloadEvent) => evento.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [pendente]);
  const totalFixas = useMemo(
    () => fixasDoMes.reduce((soma, t) => soma + t.valor, 0),
    [fixasDoMes]
  );

  const exibido = useMemo<Relatorio>(
    () =>
      incluirFixas && fixasDoMes.length > 0
        ? {
            ...atual,
            transacoes: [...atual.transacoes, ...fixasDoMes],
            totalGasto: atual.totalGasto + totalFixas,
          }
        : atual,
    [atual, incluirFixas, fixasDoMes, totalFixas]
  );

  // A lista mostra todos os gastos (os ocultos ficam riscados); totais e gráficos usam só os que sobram.
  // O gráfico por banco mostra sempre o mês inteiro: ele é o controle do filtro.
  const {
    simulado: simuladoDoMes,
    economia,
    quantidade: qtdOcultos,
  } = useMemo(() => aplicarOcultos(exibido, ocultos), [exibido, ocultos]);
  const porBancoDoMes = useMemo(
    () => calcularAgregados(simuladoDoMes).porBanco,
    [simuladoDoMes]
  );
  // Se o item filtrado some (banco excluído, gastos ocultos), o filtro cai sozinho.
  const filtro =
    filtroBanco !== null && porBancoDoMes.some((b) => b.banco === filtroBanco)
      ? filtroBanco
      : null;
  // Todo o resto (totais, gráficos, listas) vê só o item filtrado.
  const filtrado = useMemo(() => filtrarPorBanco(exibido, filtro), [exibido, filtro]);
  const agregadosCompletos = useMemo(() => calcularAgregados(filtrado), [filtrado]);
  const { simulado, economia: economiaFiltrada } = useMemo(
    () => aplicarOcultos(filtrado, ocultos),
    [filtrado, ocultos]
  );
  const agregados = useMemo(() => calcularAgregados(simulado), [simulado]);

  // Metas e média por categoria: só para quem está logado e com o mês conhecido. Valem para o
  // mês inteiro, então ignoram o filtro por banco (mas respeitam o que foi ocultado na simulação).
  const { metas, definir: definirMeta, erro: erroMetas } = useMetas(
    sessao ? mesDoRelatorio : undefined
  );
  const mesesSalvos = useMesesSalvos();
  const resumoOrcamento = useMemo(() => {
    if (!sessao || !mesDoRelatorio) return null;
    const gastoDoMes = Object.fromEntries(
      calcularAgregados(simuladoDoMes).porCategoria.map((c) => [c.categoria, c.total])
    );
    // As fixas não são salvas com a fatura: entram na média como entram no gasto do mês.
    const medias = mediaDosTresMesesAnteriores(
      somarFixasAosMeses(mesesSalvos, regrasFixas),
      mesDoRelatorio
    );
    return { itens: montarResumo(gastoDoMes, metas, medias), haMedia: medias !== null };
  }, [sessao, mesDoRelatorio, simuladoDoMes, mesesSalvos, regrasFixas, metas]);
  const cobrancasFiltradas = useMemo(
    () =>
      filtro ? cobrancasPorPessoa(filtrarPorBanco(atual, filtro).transacoes) : cobrancas,
    [filtro, atual, cobrancas]
  );
  // Gastos manuais e despesas fixas só entram nos pagamentos sem filtro ou com "Manuais e fixas".
  const mostraAvulsos = filtro === null || filtro === BANCO_AVULSO;
  const bancosDoMes = bancosDeFatura(agregadosCompletos.porBanco);
  const manuaisDoMes = mostraAvulsos
    ? atual.transacoes.filter((t) => t.origem === 'manual' && t.valor > 0)
    : [];
  const fixasDosPagamentos = sessao && mostraAvulsos ? fixasDoMes : [];
  const aPagar = faltaPagar({
    bancos: bancosDoMes,
    bancosPagos: atual.bancosPagos ?? [],
    manuais: manuaisDoMes,
    fixas: fixasDosPagamentos,
    fixasPagas,
  });
  const qtdCategorias = agregados.porCategoria.length;
  const qtdLancamentos = agregadosCompletos.quantidade;
  const qtdSemCategoria = pendentesDeCategoria.size;
  const itensDasAbas: ItemDaAba[] = [
    {
      aba: 'resumo',
      rotulo: 'Resumo',
      resumo: `${qtdCategorias} ${qtdCategorias === 1 ? 'categoria' : 'categorias'}`,
    },
    {
      aba: 'gastos',
      rotulo: 'Gastos',
      resumo:
        `${qtdLancamentos} ${qtdLancamentos === 1 ? 'lançamento' : 'lançamentos'}` +
        (qtdSemCategoria > 0 ? `, ${qtdSemCategoria} sem categoria` : ''),
      aviso:
        qtdSemCategoria > 0
          ? `${qtdSemCategoria} ${qtdSemCategoria === 1 ? 'gasto sem categoria' : 'gastos sem categoria'}`
          : undefined,
    },
    {
      aba: 'pagamentos',
      rotulo: 'Pagamentos',
      resumo:
        aPagar.itens === 0
          ? 'Cobranças e parcelas'
          : aPagar.emAberto === 0
            ? 'Tudo pago'
            : `${formatarBrl(aPagar.valor)} a pagar`,
    },
  ];
  // Só a aba aberta aparece na tela; na impressão saem todas, uma depois da outra.
  const estiloDoPainel = (a: AbaDoRelatorio) => ({
    display: aba === a ? 'block' : 'none',
    '& > *:first-of-type': { mt: 0 },
    '@media print': { display: 'block', mb: 3 },
  });
  const fracaoEconomia = exibido.totalGasto > 0 ? economia / exibido.totalGasto : 0;
  // Os números contam até o valor ao abrir e voltam a contar quando algo muda (ex.: ligar as despesas fixas).
  const totalAnimado = useNumeroAnimado(agregados.totalGasto);
  const maiorAnimado = useNumeroAnimado(agregados.maiorCategoria?.total ?? 0);
  const competencia = formatarCompetencia(agregados.competencia);

  function apagarGasto(id: string) {
    const indice = atual.transacoes.findIndex((t) => t.id === id);
    if (indice < 0) return;
    setApagado({ transacao: atual.transacoes[indice], indice });
    setAtual((r) => removerTransacao(r, id));
  }

  function desfazerApagar() {
    if (!apagado) return;
    setAtual((r) => restaurarTransacao(r, apagado.transacao, apagado.indice));
    setApagado(null);
  }

  function alternarOculto(id: string) {
    setOcultos((atual) => {
      const novo = new Set(atual);
      if (!novo.delete(id)) novo.add(id);
      return novo;
    });
  }

  const botoesExportar = (
    <Stack direction="row" spacing={1} sx={{ '@media print': { display: 'none' } }}>
      <Button
        variant="contained"
        startIcon={<PictureAsPdfOutlinedIcon />}
        onClick={() => window.print()}
        sx={{ fontWeight: 600, fontSize: 14 }}
      >
        Exportar PDF
      </Button>
      <Button
        variant="outlined"
        startIcon={<TableChartOutlinedIcon />}
        onClick={() => void exportarExcel(exibido)}
        sx={{ fontWeight: 600, fontSize: 14 }}
      >
        Exportar Excel
      </Button>
    </Stack>
  );

  return (
    <Box sx={{ width: '100%' }}>
      <Typography variant="h1" component="h1" sx={visualmenteOculto}>
        Relatório da sua fatura
      </Typography>

      <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 }, pb: { xs: 12, sm: 5 } }}>
        <Stack spacing={0}>
          {/* --- Barra superior: voltar à esquerda, exportar à direita ----- */}
          <Box
            sx={{
              mb: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
              '@media print': { display: 'none' },
            }}
          >
            <Button startIcon={<ArrowBackIcon />} onClick={onRecomecar} sx={{ ml: -1 }}>
              {rotuloVoltar}
            </Button>
            {/* No celular, os botões ficam na barra fixa de baixo. */}
            <Box sx={{ display: { xs: 'none', sm: 'block' } }}>{botoesExportar}</Box>
          </Box>

          {/* --- Aviso de arquivos não reconhecidos -------------------- */}
          {arquivosNaoReconhecidos.length > 0 && (
            <Alert severity="warning" sx={{ mb: 2, '@media print': { display: 'none' } }}>
              {arquivosNaoReconhecidos.length === 1 ? (
                <>
                  O arquivo <strong>{arquivosNaoReconhecidos[0]}</strong> não foi
                  reconhecido e não entrou no relatório. Se quiser incluir esses gastos,{' '}
                  <strong>adicione-os manualmente</strong> na aba{' '}
                  <Link
                    component="button"
                    onClick={() => setAba('gastos')}
                    sx={{ fontSize: 'inherit', verticalAlign: 'baseline' }}
                  >
                    Gastos
                  </Link>
                  .
                </>
              ) : (
                <>
                  {arquivosNaoReconhecidos.length} arquivos não foram reconhecidos:{' '}
                  <strong>{arquivosNaoReconhecidos.join(', ')}</strong>. Adicione-os{' '}
                  <strong>manualmente</strong>, na aba{' '}
                  <Link
                    component="button"
                    onClick={() => setAba('gastos')}
                    sx={{ fontSize: 'inherit', verticalAlign: 'baseline' }}
                  >
                    Gastos
                  </Link>
                  , se quiser incluí-los.
                </>
              )}
            </Alert>
          )}

          {/* --- A IA falhou em parte (ou em tudo): o relatório abriu assim mesmo --- */}
          {pendentesDeCategoria.size > 0 && avisoSemCategoria && (
            <Alert
              severity="warning"
              onClose={() => setAvisoSemCategoria(false)}
              sx={{ mb: 2, '@media print': { display: 'none' } }}
            >
              Por uma instabilidade na IA que categoriza os gastos,{' '}
              {pendentesDeCategoria.size === 1
                ? '1 gasto não foi categorizado automaticamente e ficou'
                : `${pendentesDeCategoria.size} gastos não foram categorizados automaticamente e ficaram`}{' '}
              em <strong>Outros</strong>, com a marca <strong>sem categoria</strong>.
              Escolha a categoria de cada um na aba{' '}
              <Link
                component="button"
                onClick={() => setAba('gastos')}
                sx={{ fontSize: 'inherit', verticalAlign: 'baseline' }}
              >
                Gastos
              </Link>
              , ou analise a fatura de novo daqui a pouco.
            </Alert>
          )}

          {/* --- Card de resumo --------------------------------------- */}
          <Paper
            sx={{
              p: { xs: '18px 20px', md: '24px 28px' },
              mb: 2,
              display: 'flex',
              alignItems: 'flex-end',
              gap: { xs: 3, md: 6 },
              flexWrap: 'wrap',
            }}
          >
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.75 }}>
                <Typography
                  sx={{ fontSize: 13, color: 'text.secondary', fontWeight: 500 }}
                >
                  Total gasto
                </Typography>
                {filtro && (
                  <Chip
                    size="small"
                    label={`Só ${filtro}`}
                    onDelete={() => setFiltroBanco(null)}
                    aria-label={`Filtrando por ${filtro}. Remover filtro`}
                    sx={{
                      height: 22,
                      fontSize: 12,
                      fontWeight: 600,
                      bgcolor: cores.marcaClara,
                      color: cores.marcaEscura,
                      '& .MuiChip-deleteIcon': { color: cores.marcaEscura, opacity: 0.6 },
                    }}
                  />
                )}
              </Box>
              <Typography
                sx={{
                  ...dinheiro,
                  fontSize: { xs: '2rem', md: '2.5rem' },
                  letterSpacing: '-0.03em',
                  lineHeight: 1,
                }}
              >
                {formatarBrl(totalAnimado)}
              </Typography>
              {economiaFiltrada > 0 && (
                <Typography
                  sx={{ fontSize: 13, mt: 0.75, color: '#1A6B3E', fontWeight: 600 }}
                >
                  <Box component="span" sx={{ ...dinheiro, fontSize: 13 }}>
                    − {formatarBrl(economiaFiltrada)}
                  </Box>{' '}
                  de economia simulada
                </Typography>
              )}
            </Box>

            <Divider
              orientation="vertical"
              flexItem
              sx={{ mb: 0.5, display: { xs: 'none', sm: 'block' } }}
            />

            <Box>
              <Typography
                sx={{ fontSize: 13, color: 'text.secondary', fontWeight: 500, mb: 0.75 }}
              >
                Transações
              </Typography>
              <Typography
                sx={{ fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}
              >
                {agregados.quantidade}
              </Typography>
            </Box>

            {competencia && (
              <Box>
                <Typography
                  sx={{
                    fontSize: 13,
                    color: 'text.secondary',
                    fontWeight: 500,
                    mb: 0.75,
                  }}
                >
                  Mês de referência
                </Typography>
                <Typography sx={{ fontSize: 22, fontWeight: 700 }}>
                  {competencia}
                </Typography>
              </Box>
            )}

            {/* Fatura sem mês detectado: a pessoa escolhe aqui, e a escolha vale
                para as despesas fixas e para o "Salvar no histórico". */}
            {localDoSeletor === 'resumo' && (
              <Box sx={{ '@media print': { display: 'none' } }}>
                <Typography
                  sx={{
                    fontSize: 13,
                    color: 'text.secondary',
                    fontWeight: 500,
                    mb: 0.75,
                  }}
                >
                  Mês de referência
                </Typography>
                <TextField
                  type="month"
                  size="small"
                  value={mesEscolhido}
                  onChange={(e) => setMesEscolhido(e.target.value)}
                  slotProps={{
                    htmlInput: { 'aria-label': 'Mês de referência da fatura' },
                  }}
                />
              </Box>
            )}
          </Paper>

          {/* --- Histórico: salvar este relatório --------------------- */}
          <SalvarNoHistorico
            relatorio={atual}
            mes={mesEscolhido}
            seletorNoResumo={localDoSeletor === 'resumo'}
            pendente={pendente}
            resumo={resumoMensal}
            onSalvo={setUltimoSalvo}
          />

          {/* --- Abas: o que muda o relatório inteiro fica acima delas ------ */}
          <AbasDoRelatorio itens={itensDasAbas} aba={aba} onTrocar={setAba} />

          <Box
            role="tabpanel"
            id={idDoPainel('resumo')}
            aria-labelledby={idDaAba('resumo')}
            sx={estiloDoPainel('resumo')}
          >
            {sessao && resumoMensal.estado.mes && (
              <Box sx={{ mb: 3, '@media print': { display: 'none' } }}>
                <BlocoDoResumo
                  texto={resumoMensal.estado.texto}
                  gerando={resumoMensal.estado.gerando}
                  erro={resumoMensal.estado.erro}
                  onGerar={() => void resumoMensal.gerar(resumoMensal.estado.mes!)}
                />
              </Box>
            )}
            {/* --- Visão geral: destaque e gráficos lado a lado ----------- */}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'minmax(0,1fr)',
                  md: 'repeat(2, minmax(0,1fr))',
                  lg: 'minmax(0,0.8fr) minmax(0,1.2fr) minmax(0,1fr)',
                },
                gap: 3,
                alignItems: 'stretch',
              }}
            >
              {agregados.maiorCategoria && (
                <Box
                  sx={{
                    // Em tela média ocupa a linha toda, para os dois gráficos ficarem lado a lado embaixo.
                    gridColumn: { md: '1 / -1', lg: 'auto' },
                    bgcolor: cores.tinta,
                    borderRadius: '14px',
                    p: '26px 26px 28px',
                    color: '#fff',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  <Typography sx={{ fontSize: 14, fontWeight: 500, opacity: 0.8 }}>
                    Seu maior gasto
                  </Typography>
                  {/* O marcador na cor da categoria, como na legenda da rosca. */}
                  <Box
                    sx={{ mt: 1.25, display: 'flex', alignItems: 'center', gap: 1.25 }}
                  >
                    <Box
                      aria-hidden
                      sx={{
                        width: 14,
                        height: 14,
                        borderRadius: '4px',
                        flexShrink: 0,
                        bgcolor:
                          CORES_CATEGORIA[agregados.maiorCategoria.categoria] ?? '#fff',
                      }}
                    />
                    <Box
                      component="span"
                      sx={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }}
                    >
                      {agregados.maiorCategoria.categoria}
                    </Box>
                  </Box>
                  <Typography
                    sx={{
                      ...dinheiro,
                      fontSize: { xs: '2.1rem', md: '2.6rem' },
                      letterSpacing: '-0.03em',
                      mt: 1.5,
                      lineHeight: 1,
                    }}
                  >
                    {formatarBrl(maiorAnimado)}
                  </Typography>
                  <Typography sx={{ mt: 1.5, fontSize: 15, opacity: 0.88 }}>
                    {formatarPorcentagem(agregados.maiorCategoria.fracao)} da sua fatura
                  </Typography>
                </Box>
              )}
              <Paper sx={{ p: 3 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 16, mb: 2.5 }}>
                  Gastos por categoria
                </Typography>
                <GraficoRosca
                  dados={agregados.porCategoria}
                  total={agregados.totalGasto}
                  quantidade={agregados.quantidade}
                />
              </Paper>
              <PainelBancos
                dados={porBancoDoMes}
                filtro={filtro}
                onFiltrar={setFiltroBanco}
                relatorio={atual}
                onAlterar={setAtual}
                onSemCategoria={marcarSemCategoria}
                onAnalisarArquivos={onAnalisarArquivos}
              />
            </Box>

            {/* --- Metas e média por categoria (só logado) --------------- */}
            {resumoOrcamento && mesDoRelatorio && resumoOrcamento.itens.length > 0 && (
              <CartaoOrcamento
                itens={resumoOrcamento.itens}
                mes={mesDoRelatorio}
                haMedia={resumoOrcamento.haMedia}
                mesesSalvosAntes={mesesSalvosAntes(mesesSalvos, mesDoRelatorio)}
                onDefinirMeta={definirMeta}
                erro={erroMetas}
              />
            )}

            {/* --- Ajustes do mês: ganhos e despesas fixas, lado a lado ------ */}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: '1fr',
                  md:
                    fixasDoMes.length > 0 || (faltaEscolherMes && regrasFixas.length > 0)
                      ? '1fr 1fr'
                      : '1fr',
                },
                gap: 2,
                mt: 3,
                alignItems: 'stretch',
              }}
            >
              {/* --- Ganhos: lista de entradas do mês ----------------------- */}
              <CartaoDeGanhos
                ganhos={atual.ganhos}
                onAdicionar={(g) => setAtual((r) => adicionarGanho(r, g))}
                onRemover={(i) => setAtual((r) => removerGanho(r, i))}
                resumo={filtro ? undefined : <ResumoRendaInline agregados={agregados} />}
              />

              {/* --- Despesas fixas deste mês ----------------------------- */}
              {(fixasDoMes.length > 0 ||
                (faltaEscolherMes && regrasFixas.length > 0)) && (
                <Paper
                  sx={{
                    p: { xs: '14px 20px', md: '18px 24px' },
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    flexWrap: 'wrap',
                    '@media print': { display: 'none' },
                  }}
                >
                  <Typography variant="body2" sx={{ flex: 1, minWidth: 220 }}>
                    {!mesDoRelatorio
                      ? 'Não identificamos o mês desta fatura. Escolha o mês de referência, no resumo acima, para incluir suas despesas fixas.'
                      : fixasDoMes.length === 0
                        ? `Nenhuma despesa fixa vale em ${formatarCompetencia(mesDoRelatorio) ?? mesDoRelatorio}.`
                        : `Você tem ${fixasDoMes.length} ${fixasDoMes.length === 1 ? 'despesa fixa' : 'despesas fixas'} ${
                            atual.competencia
                              ? 'neste mês'
                              : `em ${formatarCompetencia(mesDoRelatorio) ?? mesDoRelatorio}`
                          }, somando ${formatarBrl(totalFixas)}.`}
                  </Typography>
                  {fixasDoMes.length > 0 && (
                    <FormControlLabel
                      control={
                        <Switch
                          checked={incluirFixas}
                          onChange={(e) => setIncluirFixas(e.target.checked)}
                        />
                      }
                      label="Incluir no relatório"
                      sx={{ mr: 0 }}
                    />
                  )}
                </Paper>
              )}
            </Box>
          </Box>

          <Box
            role="tabpanel"
            id={idDoPainel('gastos')}
            aria-labelledby={idDaAba('gastos')}
            sx={estiloDoPainel('gastos')}
          >
            {/* --- Listagem: largura total, para o nome do gasto caber inteiro -- */}
            <Box>
              <Paper
                sx={{
                  overflow: 'hidden',
                }}
              >
                {/* Header da listagem */}
                <Box
                  sx={{
                    px: 3,
                    py: 2.5,
                    borderBottom: '1px solid',
                    borderColor: '#EEF0F2',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    flexWrap: 'wrap',
                  }}
                >
                  <Box>
                    <Typography sx={{ fontWeight: 700, fontSize: 16 }}>
                      Onde você gastou
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: 12.5,
                        color: 'text.secondary',
                        mt: 0.25,
                        '@media print': { display: 'none' },
                      }}
                    >
                      Toque no olho de um gasto para ver quanto você economizaria sem ele.
                    </Typography>
                    {filtro && (
                      <Typography
                        sx={{
                          fontSize: 12.5,
                          mt: 0.5,
                          '@media print': { display: 'none' },
                        }}
                      >
                        Mostrando só os gastos de <strong>{filtro}</strong>.{' '}
                        <Link
                          component="button"
                          onClick={() => setFiltroBanco(null)}
                          sx={{ fontSize: 'inherit', verticalAlign: 'baseline' }}
                        >
                          Ver todos
                        </Link>
                      </Typography>
                    )}
                  </Box>
                  <Box sx={{ flex: 1 }} />
                  <Button
                    size="small"
                    startIcon={<AddCircleOutlineIcon />}
                    onClick={() => setDialogoAberto(true)}
                    variant="outlined"
                    sx={{
                      borderStyle: 'dashed',
                      color: 'primary.main',
                      borderColor: '#B9C0C4',
                      fontWeight: 600,
                      fontSize: 13,
                      height: 36,
                      '@media print': { display: 'none' },
                      '&:hover': { borderColor: 'primary.main', bgcolor: '#F3F8F7' },
                    }}
                  >
                    Adicionar gasto
                  </Button>
                  <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={ordem}
                    onChange={(_, v: OrdemTransacao | null) => v && setOrdem(v)}
                    aria-label="ordenar transações"
                    sx={{
                      '@media print': { display: 'none' },
                      '& .MuiToggleButton-root': {
                        height: 36,
                        px: 1.75,
                        fontSize: 13,
                        fontWeight: 600,
                        '&.Mui-selected': {
                          bgcolor: 'primary.main',
                          color: '#fff',
                          '&:hover': { bgcolor: 'primary.dark' },
                        },
                      },
                    }}
                  >
                    <ToggleButton value="valor">Valor</ToggleButton>
                    <ToggleButton value="data">Data</ToggleButton>
                  </ToggleButtonGroup>
                </Box>

                {/* Acordeões */}
                <Box>
                  {agregadosCompletos.porCategoria.map((grupo) => (
                    <CategoriaAcordeao
                      key={grupo.categoria}
                      grupo={grupo}
                      totalGasto={agregados.totalGasto}
                      ocultos={ocultos}
                      semCategoria={pendentesDeCategoria}
                      onAlternarOculto={alternarOculto}
                      ordem={ordem}
                      abertoPorPadrao={telaGrande}
                      indice={agregadosCompletos.porCategoria.indexOf(grupo)}
                      onRecategorizar={(id, cat) =>
                        setAtual((r) => recategorizar(r, id, cat))
                      }
                      onRemover={apagarGasto}
                      onCobrar={setEmCobranca}
                    />
                  ))}
                </Box>
              </Paper>
            </Box>
          </Box>

          <Box
            role="tabpanel"
            id={idDoPainel('pagamentos')}
            aria-labelledby={idDaAba('pagamentos')}
            sx={estiloDoPainel('pagamentos')}
          >
            {/* --- Pagamentos do mês: fatura de cada banco e despesas fixas ----- */}
            <TabelaPagamentos
              bancos={bancosDoMes}
              bancosPagos={atual.bancosPagos ?? []}
              onAlternarBanco={(banco) => setAtual((r) => alternarBancoPago(r, banco))}
              manuais={manuaisDoMes}
              onAlternarManual={(id) => setAtual((r) => alternarGastoPago(r, id))}
              fixas={fixasDosPagamentos}
              fixasPagas={fixasPagas}
              onAlternarFixa={alternarFixaPaga}
              erroFixas={erroFixasPagas}
              mes={mesDoRelatorio}
            />

            {/* --- Cobrar pessoas: gastos de quem usou o cartão ------------ */}
            <TabelaCobrancas
              cobrancas={cobrancasFiltradas}
              recebidas={atual.cobrancasRecebidas}
              onAlternarRecebida={(pessoa) =>
                setAtual((r) => alternarCobrancaRecebida(r, pessoa))
              }
            />

            {/* --- Parcelamentos --------------------------------------- */}
            {agregados.parcelas.length > 0 && (
              <SecaoParcelas
                parcelas={agregados.parcelas}
                total={agregados.totalParcelas}
              />
            )}
          </Box>

          <EspacoPublicidade />

          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mt: 3, '@media print': { display: 'none' } }}
          >
            Processado no seu navegador. Nada é guardado, a menos que você salve no
            histórico.
          </Typography>

          {/* --- Rodapé: reiniciar ------------------------------------ */}
          <Divider sx={{ mt: 3, '@media print': { display: 'none' } }} />
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{
              mt: 3,
              alignItems: 'center',
              justifyContent: 'flex-end',
              '@media print': { display: 'none' },
            }}
          >
            <Button startIcon={<RestartAltIcon />} onClick={onRecomecar}>
              Analisar outra fatura
            </Button>
          </Stack>
        </Stack>
      </Container>

      {/* Economia simulada: fica à vista enquanto a pessoa percorre a lista. */}
      {qtdOcultos > 0 && (
        <Box
          role="status"
          sx={{
            position: 'fixed',
            left: 0,
            right: 0,
            mx: 'auto',
            width: 'fit-content',
            bottom: { xs: 84, sm: 24 },
            zIndex: (t) => t.zIndex.appBar + 1,
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            maxWidth: 'calc(100vw - 24px)',
            boxSizing: 'border-box',
            pl: 2,
            pr: 0.75,
            py: 0.75,
            borderRadius: '999px',
            bgcolor: cores.tinta,
            color: '#fff',
            boxShadow: '0 10px 30px rgba(20,32,36,.3)',
            '@media print': { display: 'none' },
          }}
        >
          <VisibilityOffOutlinedIcon sx={{ fontSize: 18, opacity: 0.8, flexShrink: 0 }} />
          <Box sx={{ lineHeight: 1.25 }}>
            <Typography sx={{ fontSize: 13.5, lineHeight: 'inherit' }}>
              Sem {qtdOcultos === 1 ? 'esse gasto' : `esses ${qtdOcultos} gastos`}, você
              economiza{' '}
              <Box component="span" sx={{ ...dinheiro, fontSize: 14, color: '#9BDDB9' }}>
                {formatarBrl(economia)}
              </Box>{' '}
              <Box component="span" sx={{ opacity: 0.75 }}>
                ({formatarPorcentagem(fracaoEconomia)})
              </Box>
            </Typography>
            {/* Ocultar é só simulação: some ao sair da tela e nunca vai para o histórico. */}
            <Typography sx={{ fontSize: 12, lineHeight: 'inherit', opacity: 0.7 }}>
              É só uma simulação. Os gastos ocultos não são salvos.
            </Typography>
          </Box>
          <Button
            size="small"
            onClick={() => setOcultos(new Set())}
            sx={{
              color: '#fff',
              fontWeight: 600,
              borderRadius: '999px',
              flexShrink: 0,
              '&:hover': { bgcolor: 'rgba(255,255,255,.12)' },
            }}
          >
            Limpar
          </Button>
        </Box>
      )}

      {/* Barra fixa no celular */}
      <Paper
        square
        sx={{
          display: { xs: 'block', sm: 'none' },
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          p: 1.5,
          borderTop: '1px solid',
          borderColor: 'divider',
          zIndex: (t) => t.zIndex.appBar,
          '@media print': { display: 'none' },
        }}
      >
        {botoesExportar}
      </Paper>

      <DialogoCobrarPessoa
        transacao={emCobranca}
        sugestoes={cobrancas.map((c) => c.pessoa)}
        onFechar={() => setEmCobranca(null)}
        onConfirmar={(id, pessoa) => setAtual((r) => definirCobrarDe(r, id, pessoa))}
      />

      <DialogoNovoGasto
        aberto={dialogoAberto}
        onFechar={() => setDialogoAberto(false)}
        onAdicionar={(gasto) => setAtual((r) => adicionarGasto(r, gasto))}
      />

      <Snackbar
        open={apagado !== null}
        autoHideDuration={8000}
        onClose={(_, motivo) => motivo !== 'clickaway' && setApagado(null)}
        message={apagado ? `Gasto apagado: ${apagado.transacao.descricao}` : ''}
        action={
          <Button
            size="small"
            onClick={desfazerApagar}
            sx={{ color: cores.marcaSuave, fontWeight: 700 }}
          >
            Desfazer
          </Button>
        }
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        // No celular fica acima da barra fixa (e da pílula de economia, quando aparece).
        sx={{ bottom: { xs: qtdOcultos > 0 ? 148 : 92, sm: 24 } }}
      />
    </Box>
  );
}

/** Saldo e % comprometido — só quando renda > 0, inline no card de ganhos. */
function ResumoRendaInline({ agregados }: { agregados: Agregados }) {
  if (agregados.saldo === undefined || agregados.fracaoComprometida === undefined)
    return null;
  const estourou = agregados.saldo < 0;
  return (
    <Box
      sx={{
        display: 'flex',
        gap: 3.5,
        alignItems: 'center',
        pl: 3,
        borderLeft: '1px solid',
        borderColor: '#EDEFF1',
      }}
    >
      <Box>
        <Typography
          sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 500, mb: 0.5 }}
        >
          Saldo após a fatura
        </Typography>
        <Typography
          sx={{
            ...dinheiro,
            fontSize: 21,
            color: estourou ? 'warning.dark' : 'secondary.main',
          }}
        >
          {estourou ? '– ' : ''}
          {formatarBrl(Math.abs(agregados.saldo))}
        </Typography>
      </Box>
      <Box>
        <Typography
          sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 500, mb: 0.5 }}
        >
          Renda comprometida
        </Typography>
        <Typography sx={{ ...dinheiro, fontSize: 21 }}>
          {formatarPorcentagem(agregados.fracaoComprometida)}
        </Typography>
      </Box>
    </Box>
  );
}

function CategoriaAcordeao({
  grupo,
  totalGasto,
  ocultos,
  semCategoria,
  onAlternarOculto,
  ordem,
  abertoPorPadrao,
  indice,
  onRecategorizar,
  onRemover,
  onCobrar,
}: {
  indice: number;
  grupo: CategoriaAgregada;
  /** Total da fatura já sem os gastos ocultos (base das porcentagens). */
  totalGasto: number;
  ocultos: ReadonlySet<string>;
  /** Gastos que a IA não conseguiu categorizar (recebem a marca "sem categoria"). */
  semCategoria: ReadonlySet<string>;
  onAlternarOculto: (id: string) => void;
  ordem: OrdemTransacao;
  abertoPorPadrao: boolean;
  onRecategorizar: (id: string, cat: Categoria) => void;
  onRemover: (id: string) => void;
  onCobrar: (transacao: Transacao) => void;
}) {
  const theme = useTheme();
  const telaGrande = useMediaQuery(theme.breakpoints.up('sm'));
  const transacoes = useMemo(
    () => ordenarTransacoes(grupo.transacoes, ordem),
    [grupo.transacoes, ordem]
  );
  const cor = CORES_CATEGORIA[grupo.categoria] ?? '#8A8F98';
  // O que sobra da categoria depois de ocultar gastos.
  const ocultosDaCategoria = grupo.transacoes.filter(
    (t) => ocultos.has(t.id) && podeOcultar(t)
  );
  const restante =
    grupo.total - ocultosDaCategoria.reduce((soma, t) => soma + t.valor, 0);
  const fracaoRestante = totalGasto > 0 ? restante / totalGasto : 0;
  const tudoOculto = ocultosDaCategoria.length === grupo.transacoes.length;
  const barW = totalGasto > 0 ? `${(fracaoRestante * 100).toFixed(1)}%` : '0%';

  return (
    <Accordion
      defaultExpanded={abertoPorPadrao}
      disableGutters
      elevation={0}
      sx={{
        border: 'none',
        borderBottom: '1px solid',
        borderColor: '#F0F2F3',
        '&:before': { display: 'none' },
        '& .MuiAccordionSummary-root': {
          px: { xs: 2, sm: 3 },
          transition: 'background-color 150ms',
          '&:hover': { bgcolor: cores.papel },
        },
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreIcon sx={{ color: '#B9C0C4', fontSize: 20 }} />}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.75,
            flex: 1,
            minWidth: 0,
            mr: 1.5,
          }}
        >
          {/* Tira de marca-texto na cor da categoria */}
          <Box
            sx={{
              width: 5,
              height: 30,
              borderRadius: '2px',
              bgcolor: cor,
              flexShrink: 0,
            }}
          />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              sx={{
                fontSize: 15,
                fontWeight: 600,
                color: 'text.primary',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {grupo.categoria}
            </Typography>
            <Typography
              sx={{
                fontSize: 12,
                color: 'text.secondary',
                mt: 0.25,
                whiteSpace: 'nowrap',
              }}
            >
              {grupo.transacoes.length}{' '}
              {grupo.transacoes.length === 1 ? 'transação' : 'transações'}
              {ocultosDaCategoria.length > 0 &&
                ` · ${ocultosDaCategoria.length} ${ocultosDaCategoria.length === 1 ? 'oculta' : 'ocultas'}`}
            </Typography>
          </Box>
          {/* Mini bar — só desktop */}
          {telaGrande && (
            <Box
              sx={{
                width: 120,
                height: 8,
                bgcolor: '#F0F2F3',
                borderRadius: '6px',
                overflow: 'hidden',
                flexShrink: 0,
                display: { xs: 'none', md: 'block' },
              }}
            >
              <Box
                sx={{
                  width: barW,
                  height: '100%',
                  bgcolor: cor,
                  borderRadius: '6px',
                  transformOrigin: 'left',
                  // Nasce da esquerda em sequência e, se o valor mudar, desliza até o novo tamanho.
                  animation: `fc-crescer 700ms cubic-bezier(.3,.7,.2,1) ${indice * 70}ms backwards`,
                  transition: 'width 500ms cubic-bezier(.3,.7,.2,1)',
                }}
              />
            </Box>
          )}
          <Typography
            sx={{
              ...dinheiro,
              fontSize: 15,
              minWidth: { xs: 92, sm: 108 },
              textAlign: 'right',
              flexShrink: 0,
              opacity: tudoOculto ? 0.45 : 1,
            }}
          >
            {formatarBrl(restante)}
          </Typography>
          <Typography
            sx={{
              ...dinheiro,
              fontSize: 12.5,
              color: 'text.secondary',
              fontWeight: 500,
              width: { xs: 36, sm: 42 },
              textAlign: 'right',
              flexShrink: 0,
            }}
          >
            {formatarPorcentagem(fracaoRestante)}
          </Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails
        sx={{ p: 0, pl: { xs: 2, md: '49px' }, pr: { xs: 2, sm: 3 }, pb: 1 }}
      >
        <Stack divider={<Divider />}>
          {transacoes.map((tx) => (
            <LinhaTransacao
              key={tx.id}
              transacao={tx}
              oculto={ocultos.has(tx.id)}
              semCategoria={semCategoria.has(tx.id)}
              onAlternarOculto={onAlternarOculto}
              onRecategorizar={onRecategorizar}
              onRemover={onRemover}
              onCobrar={onCobrar}
            />
          ))}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}

function LinhaTransacao({
  transacao,
  oculto,
  semCategoria,
  onAlternarOculto,
  onRecategorizar,
  onRemover,
  onCobrar,
}: {
  transacao: Transacao;
  oculto: boolean;
  semCategoria: boolean;
  onAlternarOculto: (id: string) => void;
  onRecategorizar: (id: string, cat: Categoria) => void;
  onRemover: (id: string) => void;
  onCobrar: (transacao: Transacao) => void;
}) {
  const diaMes = formatarDiaMes(transacao.data);
  const avulso = transacao.origem === 'manual' || transacao.origem === 'fixa';
  const ocultavel = podeOcultar(transacao);
  const cobravel = podeCobrar(transacao);
  return (
    <Box
      data-linha-transacao
      data-oculto={oculto || undefined}
      sx={{
        display: 'grid',
        alignItems: 'center',
        minWidth: 0,
        py: 1.25,
        // Celular e tablet: duas linhas (data, nome e valor em cima; banco, categoria, parcela e remover embaixo).
        // Computador: tudo numa linha só, com o nome ocupando o espaço que sobrar.
        columnGap: { xs: 1.5, md: 1.75 },
        rowGap: 0.75,
        gridTemplateColumns: {
          xs: '40px minmax(0,1fr) auto 32px',
          md: '44px minmax(0,1fr) 150px 48px 100px 32px 32px 28px',
        },
        gridTemplateAreas: {
          xs: '"data desc valor olho" ". extra extra cob"',
          md: '"data desc cat parc valor olho cob rem"',
        },
      }}
    >
      {/* Data sempre renderizada para manter alinhamento consistente */}
      <Typography
        sx={{
          ...dinheiro,
          fontSize: 12.5,
          fontWeight: 400,
          color: 'text.secondary',
          gridArea: 'data',
          opacity: oculto ? 0.55 : 1,
        }}
      >
        {diaMes}
      </Typography>
      <Box
        sx={{
          gridArea: 'desc',
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
          minWidth: 0,
        }}
      >
        <DicaDoGasto transacao={transacao}>
          <Typography
            data-descricao
            sx={{
              flex: '0 1 auto',
              fontSize: 14,
              color: oculto ? 'text.secondary' : '#334040',
              textDecoration: oculto ? 'line-through' : 'none',
              minWidth: 0,
              fontWeight: 500,
              lineHeight: 1.35,
              // Celular: o nome quebra em até 2 linhas em vez de sumir; computador: uma linha (o balão mostra o nome inteiro).
              overflowWrap: 'anywhere',
              display: '-webkit-box',
              WebkitBoxOrient: 'vertical',
              WebkitLineClamp: { xs: 2, md: 1 },
              overflow: 'hidden',
              cursor: 'default',
            }}
          >
            {transacao.descricao}
            {semCategoria && (
              <Chip
                size="small"
                label="sem categoria"
                title="A IA não conseguiu categorizar este gasto. Escolha a categoria."
                sx={{
                  ml: 1,
                  height: 18,
                  fontSize: 10,
                  fontWeight: 600,
                  color: '#8A6410',
                  bgcolor: '#FDF6E7',
                  border: '1px solid #F3E3BE',
                }}
              />
            )}
            {transacao.origem === 'manual' && (
              <Chip
                size="small"
                label="manual"
                sx={{ ml: 1, height: 18, fontSize: 10 }}
                variant="outlined"
              />
            )}
            {transacao.origem === 'estorno' && (
              <Chip
                size="small"
                label="estorno"
                sx={{
                  ml: 1,
                  height: 18,
                  fontSize: 10,
                  color: '#1A6B3E',
                  bgcolor: '#E8F5EE',
                  border: '1px solid #9ACFB5',
                }}
              />
            )}
            {transacao.cobrarDe && (
              <Chip
                size="small"
                icon={<PersonOutlineIcon />}
                label={transacao.cobrarDe}
                sx={{
                  ml: 1,
                  height: 18,
                  maxWidth: 140,
                  fontSize: 10,
                  bgcolor: '#EEF3FB',
                  color: '#2C4A7C',
                  '& .MuiChip-icon': { fontSize: 12, color: 'inherit' },
                }}
              />
            )}
            {transacao.origem === 'fixa' && (
              <Chip
                size="small"
                label="fixa"
                sx={{
                  ml: 1,
                  height: 18,
                  fontSize: 10,
                  bgcolor: cores.marcaClara,
                  color: cores.marcaEscura,
                }}
              />
            )}
          </Typography>
        </DicaDoGasto>
        {/* Computador: a tag acompanha o nome, na mesma linha. No celular ela vai para a segunda linha. */}
        <Box
          sx={{
            display: { xs: 'none', md: 'block' },
            flexShrink: 0,
            opacity: oculto ? 0.55 : 1,
          }}
        >
          <TagBanco banco={transacao.banco} avulso={avulso} />
        </Box>
      </Box>
      {/* No celular estes itens formam a segunda linha; no computador cada um ocupa a sua coluna. */}
      <Box
        sx={{
          gridArea: 'extra',
          display: { xs: 'flex', md: 'contents' },
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 1,
          rowGap: 0.5,
          minWidth: 0,
        }}
      >
        <Box sx={{ display: { md: 'none' }, minWidth: 0 }}>
          <TagBanco banco={transacao.banco} avulso={avulso} />
        </Box>
        <Box sx={{ gridArea: { md: 'cat' }, minWidth: 0 }}>
          {transacao.origem === 'fixa' ? (
            // Vem da regra cadastrada em "Despesas fixas": a categoria se muda lá, não aqui.
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              {transacao.categoria}
            </Typography>
          ) : (
            <SeletorCategoria
              valor={transacao.categoria}
              rotulo={transacao.descricao}
              onMudar={(cat) => onRecategorizar(transacao.id, cat)}
            />
          )}
        </Box>
        {/* Espaço fixo para a parcela: sem ele, o seletor de categoria mudava de lugar linha a linha. */}
        <Box sx={{ gridArea: { md: 'parc' }, flexShrink: 0 }}>
          {transacao.parcelamento && (
            <Chip
              size="small"
              variant="outlined"
              label={`${transacao.parcelamento.parcelaAtual}/${transacao.parcelamento.parcelaTotal}`}
              sx={{ height: 20, fontSize: 11 }}
            />
          )}
        </Box>
        {/* Despesa fixa é regra: apaga-se na tela de despesas fixas, não aqui. */}
        {transacao.origem !== 'fixa' && (
          <IconButton
            size="small"
            onClick={() => onRemover(transacao.id)}
            aria-label={`Apagar ${transacao.descricao}`}
            title="Apagar gasto"
            sx={{
              gridArea: { md: 'rem' },
              ml: { xs: 'auto', md: 0 },
              justifySelf: 'end',
              color: '#9AA4A8',
              '&:hover': { color: 'error.main', bgcolor: '#FDECEA' },
              '@media print': { display: 'none' },
            }}
          >
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        )}
      </Box>
      <Typography
        sx={{
          ...dinheiro,
          gridArea: 'valor',
          fontSize: 13.5,
          textAlign: 'right',
          whiteSpace: 'nowrap',
          color:
            transacao.origem === 'estorno'
              ? '#1A6B3E'
              : oculto
                ? 'text.secondary'
                : undefined,
          textDecoration: oculto ? 'line-through' : 'none',
        }}
      >
        {formatarBrl(transacao.valor)}
      </Typography>
      {cobravel ? (
        <Tooltip
          title={
            transacao.cobrarDe
              ? `Cobrar de ${transacao.cobrarDe} (editar)`
              : 'Outra pessoa usou meu cartão neste gasto'
          }
          enterDelay={400}
          enterTouchDelay={700}
        >
          <IconButton
            size="small"
            onClick={() => onCobrar(transacao)}
            aria-label={`${transacao.cobrarDe ? 'Editar cobrança de' : 'Cobrar de outra pessoa:'} ${transacao.descricao}`}
            sx={{
              gridArea: 'cob',
              justifySelf: 'end',
              color: transacao.cobrarDe ? '#2C4A7C' : '#9AA4A8',
              bgcolor: transacao.cobrarDe ? '#EEF3FB' : 'transparent',
              '&:hover': { color: '#2C4A7C', bgcolor: '#EEF3FB' },
              '@media print': { display: 'none' },
            }}
          >
            <PersonAddAltOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : (
        <Box sx={{ gridArea: 'cob' }} />
      )}
      {ocultavel ? (
        <Tooltip
          title={
            oculto
              ? 'Voltar a contar este gasto'
              : 'Ocultar para ver quanto você economizaria. É só uma simulação: não é salva'
          }
          enterDelay={400}
          enterTouchDelay={700}
        >
          <IconButton
            size="small"
            data-olho
            onClick={() => onAlternarOculto(transacao.id)}
            aria-pressed={oculto}
            aria-label={`${oculto ? 'Voltar a contar' : 'Ocultar'} ${transacao.descricao} na simulação de economia`}
            sx={{
              gridArea: 'olho',
              justifySelf: 'end',
              color: oculto ? 'primary.main' : '#9AA4A8',
              bgcolor: oculto ? '#E6F2F0' : 'transparent',
              '&:hover': { color: 'primary.main', bgcolor: '#E6F2F0' },
              '@media print': { display: 'none' },
            }}
          >
            {oculto ? (
              <VisibilityOffOutlinedIcon fontSize="small" />
            ) : (
              <VisibilityOutlinedIcon fontSize="small" />
            )}
          </IconButton>
        </Tooltip>
      ) : (
        <Box sx={{ gridArea: 'olho' }} />
      )}
    </Box>
  );
}

function SecaoParcelas({ parcelas, total }: { parcelas: Transacao[]; total: number }) {
  return (
    <Paper sx={{ mt: 3, overflow: 'hidden' }}>
      <Box
        sx={{
          px: 3,
          py: 2.5,
          borderBottom: '1px solid #EEF0F2',
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          columnGap: 1.5,
          rowGap: 0.5,
        }}
      >
        <CreditCardOutlinedIcon color="primary" />
        <Typography sx={{ fontWeight: 700, fontSize: 16 }}>Parcelamentos</Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ flexBasis: { xs: '100%', sm: 'auto' } }}
        >
          compras que continuam pesando nos próximos meses
        </Typography>
      </Box>

      {parcelas.length === 0 ? (
        <Box sx={{ px: 3, py: 2.5 }}>
          <Typography variant="body2" color="text.secondary">
            Nenhuma compra parcelada nesta fatura.
          </Typography>
        </Box>
      ) : (
        <>
          <Stack divider={<Divider />}>
            {parcelas.map((tx) => (
              <Box
                key={tx.id}
                sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 3, py: 1.875 }}
              >
                <Typography
                  sx={{
                    fontSize: 15,
                    fontWeight: 600,
                    flex: 1,
                    minWidth: 0,
                    // No celular o nome quebra em vez de ficar cortado.
                    overflowWrap: 'anywhere',
                    lineHeight: 1.3,
                  }}
                >
                  {tx.descricao}
                </Typography>
                {tx.parcelamento && (
                  <Chip
                    size="small"
                    label={`${tx.parcelamento.parcelaAtual}/${tx.parcelamento.parcelaTotal}`}
                    sx={{
                      height: 24,
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: '#B7791F',
                      bgcolor: '#FDF6E7',
                      border: '1px solid #F3E3BE',
                      flexShrink: 0,
                    }}
                  />
                )}
                <Typography
                  sx={{
                    ...dinheiro,
                    fontSize: 15,
                    minWidth: { xs: 'auto', sm: 120 },
                    whiteSpace: 'nowrap',
                    textAlign: 'right',
                    flexShrink: 0,
                  }}
                >
                  {formatarBrl(tx.valor)}
                  <Box
                    component="span"
                    sx={{
                      fontFamily: 'inherit',
                      fontSize: 12,
                      color: 'text.secondary',
                      fontWeight: 400,
                    }}
                  >
                    /mês
                  </Box>
                </Typography>
              </Box>
            ))}
          </Stack>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              px: 3,
              py: 2,
              bgcolor: '#FBF8F0',
            }}
          >
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: '#8A6410' }}>
              Total comprometido neste mês
            </Typography>
            <Typography sx={{ ...dinheiro, fontSize: 19, color: '#8A6410' }}>
              {formatarBrl(total)}
            </Typography>
          </Box>
        </>
      )}
    </Paper>
  );
}
