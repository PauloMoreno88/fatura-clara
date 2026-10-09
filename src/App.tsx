import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';

import { DialogoSairSemSalvar } from './components/DialogoSairSemSalvar';
import { Layout } from './components/Layout';
import { LayoutSistema } from './components/LayoutSistema';
import { TransicaoDoMes } from './components/TransicaoDoMes';
import type { AberturaDoMes } from './components/TransicaoDoMes';
import { sair, useSession } from './lib/authCliente';
import { gerarRelatorio, FalhaNaGeracao } from './lib/gerarRelatorio';
import { useTurnstile } from './lib/turnstile';
import { TelaErro } from './pages/TelaErro';
import { TelaComparacao } from './pages/TelaComparacao';
import { prepararComparacao } from './lib/prepararComparacao';
import type { EstadoComparacao } from './lib/prepararComparacao';
import { TelaDespesasFixas } from './pages/TelaDespesasFixas';
import { TelaHistorico } from './pages/TelaHistorico';
import { TelaPainel } from './pages/TelaPainel';
import { TelaInicial } from './pages/TelaInicial';
import { carregarFatura } from './lib/historico';
import { TelaProcessando } from './pages/TelaProcessando';
import type { AnaliseDaFatura } from './lib/analisarFatura';
import type { Relatorio } from './types';
import type { DestinoDoSistema } from './components/LayoutSistema';
import type { TipoErro } from './pages/TelaErro';

const carregarTelaRelatorio = () => import('./pages/TelaRelatorio');
const TelaRelatorio = lazy(() =>
  carregarTelaRelatorio().then((m) => ({ default: m.TelaRelatorio }))
);
const TelaDebugExtracao = lazy(() =>
  import('./pages/TelaDebugExtracao').then((m) => ({ default: m.TelaDebugExtracao }))
);
const TelaVisaoFutura = lazy(() =>
  import('./pages/TelaVisaoFutura').then((m) => ({ default: m.TelaVisaoFutura }))
);

/**
 * O fluxo principal é uma máquina de estados, não navegação por URL.
 * Sem login nada é persistido: recarregar a página descarta tudo.
 *
 * Quem está logado vê a área de "sistema" (barra lateral + painel); quem não
 * está vê o site com a tela inicial de apresentação. As etapas são as mesmas.
 */
export type Etapa =
  | 'inicial'
  | 'processando'
  | 'debug'
  | 'relatorio'
  | 'erro'
  | 'historico'
  | 'comparacao'
  | 'futuro'
  | 'fixas';

/** Etapas que só fazem sentido para quem está logado. */
const ETAPAS_LOGADAS: Etapa[] = ['historico', 'comparacao', 'fixas', 'futuro'];

/** Qual item da barra lateral fica ativo em cada etapa. */
function destinoAtivo(etapa: Etapa): DestinoDoSistema {
  if (etapa === 'historico') return 'historico';
  if (etapa === 'comparacao') return 'comparacao';
  if (etapa === 'fixas') return 'fixas';
  if (etapa === 'futuro') return 'futuro';
  return 'painel';
}

export default function App() {
  const { data: sessao, isPending: verificandoSessao } = useSession();
  const logado = !!sessao;
  const [etapa, setEtapa] = useState<Etapa>('inicial');
  const [tipoErro, setTipoErro] = useState<TipoErro>('inesperado');
  const [etapaDoProcessamento, setEtapaDoProcessamento] = useState(0);
  // O relatório já está pronto; a tela de processamento anima até 100% e então abre o relatório.
  const [concluido, setConcluido] = useState(false);
  // Identifica a execução em curso: se a pessoa sair no meio, uma execução antiga não mexe na tela.
  const execucao = useRef(0);
  const [relatorio, setRelatorio] = useState<Relatorio | null>(null);
  const [analises, setAnalises] = useState<AnaliseDaFatura[]>([]);
  const [arquivosNaoReconhecidos, setArquivosNaoReconhecidos] = useState<string[]>([]);
  // Gastos que ficaram em "Outros" porque a IA falhou ao categorizá-los.
  const [semCategoria, setSemCategoria] = useState<string[]>([]);
  const [abertura, setAbertura] = useState<AberturaDoMes | null>(null);
  const [comparacaoInicial, setComparacaoInicial] = useState<EstadoComparacao>();
  const aberturaEmCurso = useRef(false);
  const concluirCobertura = useRef<(() => void) | null>(null);
  const focarDestino = useRef(false);
  const aoCobrir = useCallback(() => {
    setAbertura((atual) => atual && { ...atual, fase: 'aguardando' });
    concluirCobertura.current?.();
    concluirCobertura.current = null;
  }, []);
  const aoMontarRelatorio = useCallback(() => {
    setAbertura((atual) => atual && { ...atual, fase: 'revelando' });
  }, []);
  const aoTerminarAbertura = useCallback(() => {
    focarDestino.current = true;
    setAbertura(null);
    aberturaEmCurso.current = false;
  }, []);

  useEffect(() => {
    if (abertura || !focarDestino.current) return;
    const quadro = requestAnimationFrame(() => {
      focarDestino.current = false;
      const titulo = document.querySelector<HTMLElement>('[data-tela-aberta] h1');
      if (titulo) {
        titulo.tabIndex = -1;
        titulo.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(quadro);
  }, [abertura]);

  const { containerRef, obterToken } = useTurnstile();

  // O relatório aberto tem alterações que não foram para o histórico. Sair por qualquer caminho
  // (barra lateral, voltar, nova fatura) pede confirmação antes.
  const [alteracoesPendentes, setAlteracoesPendentes] = useState(false);
  const [saidaAConfirmar, setSaidaAConfirmar] = useState<(() => void) | null>(null);
  const aoMudarPendencia = useCallback(
    (pendente: boolean) => setAlteracoesPendentes(pendente),
    []
  );

  function protegerSaida(acao: () => void) {
    if ((etapa === 'relatorio' || etapa === 'futuro') && alteracoesPendentes)
      setSaidaAConfirmar(() => acao);
    else acao();
  }

  // Ao sair da conta, telas que só existem para quem está logado voltam ao início.
  useEffect(() => {
    if (!verificandoSessao && !logado && ETAPAS_LOGADAS.includes(etapa))
      setEtapa('inicial');
  }, [verificandoSessao, logado, etapa]);

  function falhar(tipo: TipoErro) {
    cancelarAbertura();
    setTipoErro(tipo);
    setEtapa('erro');
  }

  function recomecar() {
    execucao.current++;
    cancelarAbertura();
    setConcluido(false);
    setRelatorio(null);
    setAnalises([]);
    setArquivosNaoReconhecidos([]);
    setSemCategoria([]);
    setEtapaDoProcessamento(0);
    setEtapa('inicial');
  }

  /** Navegação da barra lateral: descarta qualquer processamento em andamento. */
  function navegar(destino: DestinoDoSistema) {
    if (
      destino === destinoAtivo(etapa) &&
      (etapa === 'futuro' || etapa === 'fixas' || etapa === 'historico')
    )
      return;
    setAlteracoesPendentes(false);
    if (destino === 'comparacao') {
      void abrirComparacao();
      return;
    }
    if (destino === 'painel') {
      recomecar();
      return;
    }
    execucao.current++;
    cancelarAbertura();
    setConcluido(false);
    setEtapa(destino);
  }

  function cancelarAbertura() {
    concluirCobertura.current?.();
    concluirCobertura.current = null;
    aberturaEmCurso.current = false;
    focarDestino.current = false;
    setAbertura(null);
  }

  function cobrirTela(
    tipo: NonNullable<AberturaDoMes['tipo']>,
    competencia = '',
    origem?: HTMLElement
  ) {
    aberturaEmCurso.current = true;
    const retangulo = origem?.getBoundingClientRect();
    const x = retangulo ? retangulo.left + retangulo.width / 2 : window.innerWidth / 2;
    const y = retangulo ? retangulo.top + retangulo.height / 2 : window.innerHeight / 2;
    const raio = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );
    const coberto = new Promise<void>((resolve) => {
      concluirCobertura.current = resolve;
    });
    setAbertura({
      tipo,
      competencia,
      x,
      y,
      raio,
      fase: 'cobrindo',
      movimentoReduzido: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    return coberto;
  }

  async function abrirComparacao() {
    if (aberturaEmCurso.current || etapa === 'comparacao') return;
    const minhaExecucao = ++execucao.current;
    setConcluido(false);
    const coberto = cobrirTela('comparacao');
    const dados = prepararComparacao().then((resultado) => {
      if (
        minhaExecucao === execucao.current &&
        resultado.tipo === 'pronto' &&
        resultado.meses.length >= 2
      ) {
        const meses: [string, string] = [
          resultado.meses.at(-2)!.competencia,
          resultado.meses.at(-1)!.competencia,
        ];
        setAbertura((atual) => atual && { ...atual, meses });
      }
      return resultado;
    });
    const [inicial] = await Promise.all([dados, coberto]);
    if (minhaExecucao !== execucao.current) return;
    setComparacaoInicial(inicial);
    window.scrollTo({ top: 0, behavior: 'instant' });
    setEtapa('comparacao');
  }

  async function revelarAnalise() {
    if (aberturaEmCurso.current || !relatorio) return;
    const minhaExecucao = execucao.current;
    const origem = document.querySelector<HTMLElement>('[data-extrato-processando]');
    const coberto = cobrirTela(
      'analise',
      relatorio.competencia ?? '',
      origem ?? undefined
    );
    try {
      await Promise.all([coberto, carregarTelaRelatorio()]);
      if (minhaExecucao !== execucao.current) return;
      window.scrollTo({ top: 0, behavior: 'instant' });
      setEtapa('relatorio');
    } catch {
      if (minhaExecucao !== execucao.current) return;
      falhar('inesperado');
    }
  }

  /** Abre um mês salvo no histórico como se fosse um relatório recém-gerado. */
  async function abrirDoHistorico(competencia: string, origem?: HTMLElement) {
    if (aberturaEmCurso.current) return;
    const minhaExecucao = ++execucao.current;
    const coberto = cobrirTela('mes', competencia, origem);
    let salvo: Relatorio;
    try {
      [salvo] = await Promise.all([
        carregarFatura(competencia),
        carregarTelaRelatorio(),
        coberto,
      ]);
    } catch (erro) {
      if (minhaExecucao !== execucao.current) return;
      cancelarAbertura();
      throw erro;
    }
    if (minhaExecucao !== execucao.current) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    setRelatorio(salvo);
    setAnalises([]);
    setArquivosNaoReconhecidos([]);
    setSemCategoria([]);
    setEtapa('relatorio');
  }

  async function processar(arquivos: File[]) {
    const minhaExecucao = ++execucao.current;
    cancelarAbertura();
    setEtapaDoProcessamento(0);
    setConcluido(false);
    setEtapa('processando');

    try {
      const resultado = await gerarRelatorio(arquivos, {
        aoAvancarEtapa: (e) =>
          minhaExecucao === execucao.current && setEtapaDoProcessamento(e),
        obterToken,
      });
      if (minhaExecucao !== execucao.current) return;
      setRelatorio(resultado.relatorio);
      setAnalises(resultado.analises);
      setArquivosNaoReconhecidos(resultado.arquivosNaoReconhecidos);
      setSemCategoria(resultado.idsSemCategoria);
      // A importação começa enquanto o progresso termina, evitando uma tela vazia na revelação.
      void carregarTelaRelatorio().catch(() => undefined);
      // Não abre o relatório já: a tela de processamento termina a animação e avisa.
      setConcluido(true);
    } catch (erro) {
      if (minhaExecucao !== execucao.current) return;
      falhar(erro instanceof FalhaNaGeracao ? erro.motivo : 'inesperado');
    }
  }

  // Antes de saber se há sessão, não mostramos nenhuma das duas visões (evita piscar a
  // apresentação do site para quem já está logado).
  if (verificandoSessao) {
    return (
      <Box sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  const conteudo = (
    <>
      {etapa === 'inicial' &&
        (logado ? (
          <TelaPainel
            onArquivosEscolhidos={processar}
            onAbrirMes={abrirDoHistorico}
            onNavegar={navegar}
          />
        ) : (
          <TelaInicial onArquivosEscolhidos={processar} />
        ))}

      {etapa === 'processando' && (
        <TelaProcessando
          etapaAtual={etapaDoProcessamento}
          concluido={concluido}
          onTerminou={() => void revelarAnalise()}
        />
      )}

      {etapa === 'debug' && analises.length > 0 && (
        <Suspense fallback={<CarregandoTela />}>
          <TelaDebugExtracao analise={analises[0]} onRecomecar={recomecar} />
        </Suspense>
      )}

      {etapa === 'relatorio' && relatorio && (
        <Suspense fallback={<CarregandoTela />}>
          <RelatorioPronto onPronto={aoMontarRelatorio}>
            <TelaRelatorio
              relatorio={relatorio}
              arquivosNaoReconhecidos={arquivosNaoReconhecidos}
              semCategoria={semCategoria}
              onRecomecar={() => protegerSaida(recomecar)}
              rotuloVoltar={logado ? 'Voltar ao painel' : 'Voltar ao início'}
              onAlteracoesPendentes={aoMudarPendencia}
              onAnalisarArquivos={(arquivos) => gerarRelatorio(arquivos, { obterToken })}
            />
          </RelatorioPronto>
        </Suspense>
      )}

      {etapa === 'historico' && (
        <TelaHistorico
          onAbrir={abrirDoHistorico}
          onComparar={() => void abrirComparacao()}
        />
      )}

      {etapa === 'comparacao' && (
        <RelatorioPronto onPronto={aoMontarRelatorio}>
          <TelaComparacao inicial={comparacaoInicial} onAbrirMes={abrirDoHistorico} />
        </RelatorioPronto>
      )}

      {etapa === 'fixas' && <TelaDespesasFixas />}
      {etapa === 'futuro' && (
        <Suspense fallback={<CarregandoTela />}>
          <TelaVisaoFutura
            onNavegarPainel={() => protegerSaida(recomecar)}
            onPendencia={aoMudarPendencia}
          />
        </Suspense>
      )}

      {etapa === 'erro' && <TelaErro tipo={tipoErro} onTentarNovamente={recomecar} />}

      {/* Contêiner do Turnstile: invisível, a menos que a Cloudflare exija uma interação; aí aparece
          neste canto, visível em qualquer tela (e fora da impressão). */}
      <div
        ref={containerRef}
        className="turnstile-canto"
        style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 1400 }}
      />

      <DialogoSairSemSalvar
        tipo={etapa === 'futuro' ? 'planejamento' : 'relatorio'}
        aberto={saidaAConfirmar !== null}
        onContinuar={() => setSaidaAConfirmar(null)}
        onSair={() => {
          const acao = saidaAConfirmar;
          setSaidaAConfirmar(null);
          setAlteracoesPendentes(false);
          acao?.();
        }}
      />
    </>
  );

  const layout = logado ? (
    <LayoutSistema
      ativo={destinoAtivo(etapa)}
      onNavegar={(destino) => {
        if (destino !== etapa) protegerSaida(() => navegar(destino));
      }}
      onNovaFatura={(arquivos) => protegerSaida(() => void processar(arquivos))}
      onSair={() => protegerSaida(() => void sair())}
    >
      {conteudo}
    </LayoutSistema>
  ) : (
    <Layout onIrParaInicio={() => protegerSaida(recomecar)}>{conteudo}</Layout>
  );
  return (
    <>
      <Box inert={abertura !== null}>{layout}</Box>
      {abertura && (
        <TransicaoDoMes
          abertura={abertura}
          onCobriu={aoCobrir}
          onTerminou={aoTerminarAbertura}
        />
      )}
    </>
  );
}

function RelatorioPronto({
  children,
  onPronto,
}: {
  children: React.ReactNode;
  onPronto: () => void;
}) {
  useEffect(onPronto, [onPronto]);
  return (
    <Box data-tela-aberta sx={{ width: '100%', minWidth: 0 }}>
      {children}
    </Box>
  );
}

function CarregandoTela() {
  return (
    <Box sx={{ flexGrow: 1, display: 'grid', placeItems: 'center', py: 8 }}>
      <CircularProgress />
    </Box>
  );
}
