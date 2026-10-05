import { criarAuth, type EnvAuth } from './_auth';

/**
 * Descobre quem está logado a partir do cookie da requisição.
 *
 * Retorna `null` quando não há sessão válida; `'config-ausente'` quando o login
 * não está configurado (o chamador responde 500, falhando fechado).
 */
export async function obterUsuarioId(
  request: Request,
  env: EnvAuth
): Promise<string | null | 'config-ausente'> {
  const auth = criarAuth(env);
  if (!auth) return 'config-ausente';
  const sessao = await auth.api.getSession({ headers: request.headers });
  return sessao?.user.id ?? null;
}

/**
 * Proteção contra CSRF nas rotas que alteram dados: a requisição precisa vir da
 * própria origem do site. (O cookie já é SameSite=Lax; isto é a segunda camada.)
 */
export function origemPermitida(request: Request, env: EnvAuth): boolean {
  const origem = request.headers.get('Origin');
  return !!origem && !!env.BETTER_AUTH_URL && origem === env.BETTER_AUTH_URL;
}

export function responderJson(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: {
      'Content-Type': 'application/json',
      // Dados financeiros do usuário: nunca em cache.
      'Cache-Control': 'no-store',
    },
  });
}
