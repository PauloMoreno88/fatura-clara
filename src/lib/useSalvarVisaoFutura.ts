import { useCallback, useEffect, useRef, useState } from 'react';
import type { ConteudoFuturo, PlanejamentoFuturo } from './visaoFutura';
import {
  FalhaNaVisaoFutura,
  mensagemVisaoFutura,
  salvarVisaoFutura,
} from './visaoFuturaApi';

/** Uma gravação por vez; alterações durante o envio entram no próximo lote. */
export function useSalvarVisaoFutura(
  plano: PlanejamentoFuturo,
  onPendencia: (pendente: boolean) => void,
  onVersao: (id: string, versao: number) => void
) {
  const [futuro, setFuturo] = useState<ConteudoFuturo>(plano.futuro);
  const [salvo, setSalvo] = useState(JSON.stringify(plano.futuro));
  const [estado, setEstado] = useState<'salvo' | 'aguardando' | 'salvando' | 'erro'>(
    'salvo'
  );
  const [erro, setErro] = useState('');
  const [bloqueado, setBloqueado] = useState(false);
  const atual = useRef(futuro);
  atual.current = futuro;
  const versao = useRef(plano.versao);
  const enviando = useRef(false);
  const ativo = useRef(true);
  const json = JSON.stringify(futuro);
  const pendente = json !== salvo;

  useEffect(() => {
    ativo.current = true;
    return () => {
      ativo.current = false;
    };
  }, []);
  useEffect(() => {
    onPendencia(pendente);
  }, [pendente, onPendencia]);
  useEffect(() => {
    if (!pendente) return;
    const avisar = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [pendente]);

  const salvar = useCallback(async () => {
    if (enviando.current) return;
    enviando.current = true;
    const enviado = atual.current;
    setEstado('salvando');
    setErro('');
    try {
      const resposta = await salvarVisaoFutura(plano.id, versao.current, enviado);
      versao.current = resposta.versao;
      if (!ativo.current) return;
      onVersao(plano.id, resposta.versao);
      setSalvo(JSON.stringify(enviado));
      setEstado('salvo');
    } catch (falha) {
      if (!ativo.current) return;
      setErro(mensagemVisaoFutura(falha));
      setBloqueado(
        falha instanceof FalhaNaVisaoFutura &&
          ['conflito', 'referencia-mudou', 'sem-referencia', 'nao-autenticado'].includes(
            falha.motivo
          )
      );
      setEstado('erro');
    } finally {
      enviando.current = false;
    }
  }, [plano.id, onVersao]);

  useEffect(() => {
    if (!pendente || estado === 'salvando' || estado === 'erro') return;
    const timer = window.setTimeout(() => void salvar(), 800);
    return () => window.clearTimeout(timer);
  }, [json, pendente, estado, salvar]);

  function editar(acao: (anterior: ConteudoFuturo) => ConteudoFuturo) {
    if (bloqueado) return;
    setFuturo(acao);
    setEstado((e) => (e === 'erro' || e === 'salvando' ? e : 'aguardando'));
  }
  return { futuro, editar, estado, erro, bloqueado, pendente, salvar };
}
