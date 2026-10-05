import { criarAuth, type EnvAuth } from '../../_auth';

/**
 * Rota catch-all do Better Auth: `/api/auth/*` (login Google, callback, sessão, logout).
 * Toda a lógica vive na biblioteca; aqui só entregamos a requisição.
 */
export const onRequest = async (contexto: {
  request: Request;
  env: EnvAuth;
}): Promise<Response> => {
  const auth = criarAuth(contexto.env);
  if (!auth) {
    // Falta de configuração é problema nosso: falha fechado.
    return new Response(JSON.stringify({ erro: 'config-ausente' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
  return auth.handler(contexto.request);
};
