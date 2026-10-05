/**
 * Verificação do Cloudflare Turnstile no servidor (seção 11).
 *
 * O endpoint só processa uma análise com um token válido — é a defesa principal
 * contra custo elevado (cada análise vira uma chamada paga ao Gemini). Os tokens
 * do Turnstile são de uso único: reenviar o mesmo token é rejeitado pela própria
 * Cloudflare aqui.
 *
 * Separado do arquivo de rota (e com prefixo `_`, ignorado pelo Pages) para
 * poder ser testado sem subir servidor, injetando um `fetch` de mentira.
 */

const URL_SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export interface ResultadoTurnstile {
  sucesso: boolean;
  /** Códigos de erro da Cloudflare (ou os nossos, em falhas de transporte). */
  codigos: string[];
}

/** Assinatura mínima de fetch, para dar para injetar um dublê nos testes. */
type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export async function verificarTurnstile(
  token: string,
  secret: string,
  ip: string | undefined,
  fetchImpl: FetchLike = fetch
): Promise<ResultadoTurnstile> {
  // Sem token nem chamamos a Cloudflare — economiza uma ida à rede.
  if (!token) return { sucesso: false, codigos: ['missing-input-response'] };

  const corpo = new URLSearchParams();
  corpo.set('secret', secret);
  corpo.set('response', token);
  if (ip) corpo.set('remoteip', ip);

  let resposta: Response;
  try {
    resposta = await fetchImpl(URL_SITEVERIFY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: corpo.toString(),
    });
  } catch {
    return { sucesso: false, codigos: ['erro-de-rede'] };
  }

  if (!resposta.ok) {
    return { sucesso: false, codigos: [`http-${resposta.status}`] };
  }

  const dados = (await resposta.json()) as {
    success?: boolean;
    'error-codes'?: string[];
  };

  return {
    sucesso: dados.success === true,
    codigos: dados['error-codes'] ?? [],
  };
}
