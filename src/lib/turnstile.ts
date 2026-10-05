import { useCallback, useEffect, useRef } from 'react';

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
      'error-callback'?: () => void;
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
    script.onerror = () => rejeitar(new Error('falha ao carregar o Turnstile'));
    document.head.appendChild(script);
  });

  return scriptCarregando;
}

/**
 * Hook que gerencia o widget e expõe `obterToken()`.
 *
 * Renderize `<div ref={containerRef} />` em algum ponto sempre montado (o `App`).
 * `obterToken()` dispara o desafio e resolve com um token novo — de uso único,
 * então cada chamada gera um token fresco.
 */
export function useTurnstile() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  // Resolvedores pendentes de `obterToken`, atendidos pelo callback do widget.
  const pendentesRef = useRef<{
    resolver: (token: string) => void;
    rejeitar: (erro: Error) => void;
  } | null>(null);

  useEffect(() => {
    let cancelado = false;
    const container = containerRef.current;
    if (!container) return;

    carregarScript()
      .then(() => {
        if (cancelado || !window.turnstile || !container) return;

        widgetIdRef.current = window.turnstile.render(container, {
          sitekey: resolverSiteKey(),
          execution: 'execute',
          appearance: 'interaction-only',
          callback: (token) => {
            pendentesRef.current?.resolver(token);
            pendentesRef.current = null;
          },
          'error-callback': () => {
            pendentesRef.current?.rejeitar(new Error('turnstile-erro'));
            pendentesRef.current = null;
          },
          'expired-callback': () => {
            pendentesRef.current?.rejeitar(new Error('turnstile-expirado'));
            pendentesRef.current = null;
          },
        });
      })
      .catch(() => {
        // Sem script, obterToken vai rejeitar; a UI cai no estado de verificação.
      });

    return () => {
      cancelado = true;
      const id = widgetIdRef.current;
      if (id && window.turnstile) {
        window.turnstile.remove(id);
      }
      widgetIdRef.current = null;
    };
  }, []);

  const obterToken = useCallback((): Promise<string> => {
    return new Promise<string>((resolver, rejeitar) => {
      const id = widgetIdRef.current;
      if (!id || !window.turnstile) {
        rejeitar(new Error('turnstile-indisponivel'));
        return;
      }

      // Um resolvedor pendente anterior não deve ficar preso.
      pendentesRef.current?.rejeitar(new Error('turnstile-substituido'));
      pendentesRef.current = { resolver, rejeitar };

      // reset garante um token novo (o anterior é de uso único); execute dispara.
      window.turnstile.reset(id);
      window.turnstile.execute(id);
    });
  }, []);

  return { containerRef, obterToken };
}
