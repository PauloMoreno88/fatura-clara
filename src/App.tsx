import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';

import { DialogoSairSemSalvar } from './components/DialogoSairSemSalvar';
import { Layout } from './components/Layout';
import { LayoutSistema } from './components/LayoutSistema';
import { useSession } from './lib/authCliente';
import { gerarRelatorio, FalhaNaGeracao } from './lib/gerarRelatorio';
import { useTurnstile } from './lib/turnstile';
import { TelaErro } from './pages/TelaErro';
import { TelaComparacao } from './pages/TelaComparacao';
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

const TelaRelatorio = lazy(() =>
  import('./pages/TelaRelatorio').then((m) => ({ default: m.TelaRelatorio }))
);
const TelaDebugExtracao = lazy(() =>
  import('./pages/TelaDebugExtracao').then((m) => ({ default: m.TelaDebugExtracao }))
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
  | 'fixas';

/** Etapas que só fazem sentido para quem está logado. */
const ETAPAS_LOGADAS: Etapa[] = ['historico', 'comparacao', 'fixas'];

/** Qual item da barra lateral fica ativo em cada etapa. */
function destinoAtivo(etapa: Etapa): DestinoDoSistema {
  if (etapa === 'historico') return 'historico';
  if (etapa === 'comparacao') return 'comparacao';
  if (etapa === 'fixas') return 'fixas';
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

  const { containerRef, obterToken } = useTurnstile();

  // O relatório aberto tem alterações que não foram para o histórico. Sair por qualquer caminho
  // (barra lateral, voltar, nova fatura) pede confirmação antes.
  const [alteracoesPendentes, setAlteracoesPendentes] = useState(false);
  const [saidaAConfirmar, setSaidaAConfirmar] = useState<(() => void) | null>(null);
  const aoMudarPendencia = useCallback((pendente: boolean) => setAlteracoesPendentes(pendente), []);

  function protegerSaida(acao: () => void) {
    if (etapa === 'relatorio' && alteracoesPendentes) setSaidaAConfirmar(() => acao);
    else acao();
  }

  // Ao sair da conta, telas que só existem para quem está logado voltam ao início.
  useEffect(() => {
    if (!verificandoSessao && !logado && ETAPAS_LOGADAS.includes(etapa)) setEtapa('inicial');
  }, [verificandoSessao, logado, etapa]);

  function falhar(tipo: TipoErro) {
    setTipoErro(tipo);
    setEtapa('erro');
  }

  function recomecar() {
    execucao.current++;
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
    if (destino === 'painel') {
      recomecar();
      return;
    }
    execucao.current++;
    setConcluido(false);
    setEtapa(destino);
  }

  /** Abre um mês salvo no histórico como se fosse um relatório recém-gerado. */
  async function abrirDoHistorico(competencia: string) {
    const salvo = await carregarFatura(competencia);
    setRelatorio(salvo);
    setAnalises([]);
    setArquivosNaoReconhecidos([]);
    setSemCategoria([]);
    setEtapa('relatorio');
  }

  async function processar(arquivos: File[]) {
    const minhaExecucao = ++execucao.current;
    setEtapaDoProcessamento(0);
    setConcluido(false);
    setEtapa('processando');

    try {
      const resultado = await gerarRelatorio(arquivos, {
        aoAvancarEtapa: (e) => minhaExecucao === execucao.current && setEtapaDoProcessamento(e),
        obterToken,
      });
      if (minhaExecucao !== execucao.current) return;
      setRelatorio(resultado.relatorio);
      setAnalises(resultado.analises);
      setArquivosNaoReconhecidos(resultado.arquivosNaoReconhecidos);
      setSemCategoria(resultado.idsSemCategoria);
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
          onTerminou={() => setEtapa('relatorio')}
        />
      )}

      {etapa === 'debug' && analises.length > 0 && (
        <Suspense fallback={<CarregandoTela />}>
          <TelaDebugExtracao analise={analises[0]} onRecomecar={recomecar} />
        </Suspense>
      )}

      {etapa === 'relatorio' && relatorio && (
        <Suspense fallback={<CarregandoTela />}>
          <TelaRelatorio
            relatorio={relatorio}
            arquivosNaoReconhecidos={arquivosNaoReconhecidos}
            semCategoria={semCategoria}
            onRecomecar={() => protegerSaida(recomecar)}
            rotuloVoltar={logado ? 'Voltar ao painel' : 'Voltar ao início'}
            onAlteracoesPendentes={aoMudarPendencia}
            onAnalisarArquivos={(arquivos) => gerarRelatorio(arquivos, { obterToken })}
          />
        </Suspense>
      )}

      {etapa === 'historico' && (
        <TelaHistorico
          onAbrir={abrirDoHistorico}
          onComparar={() => setEtapa('comparacao')}
        />
      )}

      {etapa === 'comparacao' && <TelaComparacao />}

      {etapa === 'fixas' && <TelaDespesasFixas />}

      {etapa === 'erro' && <TelaErro tipo={tipoErro} onTentarNovamente={recomecar} />}

      {/* Contêiner do Turnstile: invisível, a menos que a Cloudflare exija uma interação; aí aparece
          neste canto, visível em qualquer tela (e fora da impressão). */}
      <div
        ref={containerRef}
        className="turnstile-canto"
        style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 1400 }}
      />

      <DialogoSairSemSalvar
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

  return logado ? (
    <LayoutSistema
      ativo={destinoAtivo(etapa)}
      onNavegar={(destino) => protegerSaida(() => navegar(destino))}
      onNovaFatura={(arquivos) => protegerSaida(() => void processar(arquivos))}
    >
      {conteudo}
    </LayoutSistema>
  ) : (
    <Layout onIrParaInicio={() => protegerSaida(recomecar)}>{conteudo}</Layout>
  );
}

function CarregandoTela() {
  return (
    <Box sx={{ flexGrow: 1, display: 'grid', placeItems: 'center', py: 8 }}>
      <CircularProgress />
    </Box>
  );
}
