import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Integração com o Cloudflare Turnstile no cliente (seções 9.1 e 11).
 *
 * Sem dependência: carrega o script da Cloudflare uma vez e usa a API global
 * `window.turnstile`. O widget é "interaction-only" — invisível a menos que a
 * Cloudflare julgue necessário um desafio — e roda sob demanda, no momento em
 * que a pessoa envia a fatura, via `obterToken()`.
 */

const URL_SCRIPT =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** Chave de teste da Cloudflare que sempre passa — usada em dev sem chave real. */
const SITE_KEY_TESTE = '1x00000000000000000000AA';

/** Quanto tempo `obterToken` espera o widget ficar pronto (o script pode ainda estar carregando). */
const ESPERA_DO_WIDGET_MS = 8000;

/** Quanto tempo o desafio pode levar. Passado isso, falhamos em vez de deixar a tela parada para sempre. */
const LIMITE_DO_DESAFIO_MS = 30_000;

function resolverSiteKey(): string {
  const doAmbiente = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  if (doAmbiente) return doAmbiente;

  if (import.meta.env.DEV) {
    // Em desenvolvimento, sem chave configurada, usa a de teste (sempre passa).
    return SITE_KEY_TESTE;
  }

  // Em produção a chave é obrigatória; sinalizamos alto e falhamos na obtenção.
  console.error('VITE_TURNSTILE_SITE_KEY ausente — o Turnstile não vai funcionar.');
  return '';
}

interface TurnstileApi {
  render: (
    container: HTMLElement,
    opcoes: {
      sitekey: string;
      callback: (token: string) => void;
      'error-callback'?: (codigo?: string | number) => void;
      'expired-callback'?: () => void;
      execution?: 'render' | 'execute';
      appearance?: 'always' | 'execute' | 'interaction-only';
    }
  ) => string;
  execute: (widgetId: string) => void;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptCarregando: Promise<void> | null = null;

/** Carrega o script do Turnstile uma única vez para toda a aplicação. */
function carregarScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (scriptCarregando) return scriptCarregando;

  scriptCarregando = new Promise<void>((resolver, rejeitar) => {
    const script = document.createElement('script');
    script.src = URL_SCRIPT;
    script.async = true;
    script.defer = true;
    script.onload = () => resolver();
    script.onerror = () => {
      // Permite tentar de novo numa próxima montagem (ex.: a rede voltou).
      scriptCarregando = null;
      rejeitar(new Error('falha ao carregar o Turnstile'));
    };
    document.head.appendChild(script);
  });

  return scriptCarregando;
}

/**
 * Hook que gerencia o widget e expõe `obterToken()`.
 *
 * `containerRef` é um **ref de função** (e não um objeto `useRef`) de propósito:
 * o `App` só renderiza o `<div>` do widget depois de saber se há sessão, e troca de
 * visão (site ↔ sistema) ao entrar ou sair da conta. Com um ref de objeto, o efeito
 * rodava uma vez, via o contêiner ainda inexistente e desistia para sempre. Aqui o
 * efeito acompanha o elemento: quando ele aparece, o widget é criado; quando ele
 * muda ou some, o widget é refeito ou removido.
 *
 * Renderize `<div ref={containerRef} />`. `obterToken()` dispara o desafio e resolve
 * com um token novo — de uso único, então cada chamada gera um token fresco.
 */
export function useTurnstile() {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  // Resolvedores pendentes de `obterToken`, atendidos pelo callback do widget.
  const pendentesRef = useRef<{
    resolver: (token: string) => void;
    rejeitar: (erro: Error) => void;
  } | null>(null);

  useEffect(() => {
    if (!container) return;
    let cancelado = false;

    carregarScript()
      .then(() => {
        if (cancelado || !window.turnstile) return;

        widgetIdRef.current = window.turnstile.render(container, {
          sitekey: resolverSiteKey(),
          execution: 'execute',
          appearance: 'interaction-only',
          callback: (token) => {
            pendentesRef.current?.resolver(token);
            pendentesRef.current = null;
          },
          'error-callback': (codigo) => {
            // O código diz o motivo (ex.: 110200 = endereço não cadastrado no widget).
            console.warn('Turnstile: erro', codigo);
            pendentesRef.current?.rejeitar(new Error('turnstile-erro'));
            pendentesRef.current = null;
          },
          'expired-callback': () => {
            pendentesRef.current?.rejeitar(new Error('turnstile-expirado'));
            pendentesRef.current = null;
          },
        });
      })
      .catch((erro) => {
        console.warn('Turnstile: não foi possível carregar o script', erro);
      });

    return () => {
      cancelado = true;
      const id = widgetIdRef.current;
      if (id && window.turnstile) {
        window.turnstile.remove(id);
      }
      widgetIdRef.current = null;
    };
  }, [container]);

  const obterToken = useCallback(async (): Promise<string> => {
    // O widget pode ainda estar sendo criado (script carregando): espera um pouco em vez de falhar já.
    const limite = Date.now() + ESPERA_DO_WIDGET_MS;
    while ((!widgetIdRef.current || !window.turnstile) && Date.now() < limite) {
      await new Promise((r) => setTimeout(r, 100));
    }

    const id = widgetIdRef.current;
    if (!id || !window.turnstile) {
      throw new Error('turnstile-indisponivel');
    }

    return new Promise<string>((resolver, rejeitar) => {
      // Um resolvedor pendente anterior não deve ficar preso.
      pendentesRef.current?.rejeitar(new Error('turnstile-substituido'));

      const limite = setTimeout(() => {
        pendentesRef.current = null;
        rejeitar(new Error('turnstile-demorou'));
      }, LIMITE_DO_DESAFIO_MS);

      pendentesRef.current = {
        resolver: (token) => {
          clearTimeout(limite);
          resolver(token);
        },
        rejeitar: (erro) => {
          clearTimeout(limite);
          rejeitar(erro);
        },
      };

      // reset garante um token novo (o anterior é de uso único); execute dispara.
      window.turnstile!.reset(id);
      window.turnstile!.execute(id);
    });
  }, []);

  return { containerRef: setContainer, obterToken };
}
