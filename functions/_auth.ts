import { betterAuth } from 'better-auth';
import type { BancoD1 } from './_d1';

/**
 * Autenticação — Better Auth sobre o D1, só com login do Google (sem senha).
 *
 * A instância é criada a cada requisição: no Workers, `env` (e o binding do D1)
 * só existe dentro do handler, não no escopo do módulo.
 *
 * O login é OPCIONAL no produto: quem não entra continua usando o app sem
 * guardar nada. Estas rotas só existem para quem quiser histórico.
 */

export interface EnvAuth {
  /** Binding do D1 (ver `wrangler.toml`). */
  DB?: BancoD1;
  BETTER_AUTH_SECRET?: string;
  /** URL pública do site, sem barra final (ex.: https://faturaclara.pages.dev). */
  BETTER_AUTH_URL?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
}

/** Devolve `null` quando falta configuração: o chamador responde 500, sem tentar adivinhar. */
export function criarAuth(env: EnvAuth) {
  const { DB, BETTER_AUTH_SECRET, BETTER_AUTH_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = env;
  if (!DB || !BETTER_AUTH_SECRET || !BETTER_AUTH_URL || !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    return null;
  }

  return betterAuth({
    database: DB,
    secret: BETTER_AUTH_SECRET,
    baseURL: BETTER_AUTH_URL,
    // Só a própria origem pode iniciar fluxos de login.
    trustedOrigins: [BETTER_AUTH_URL],
    socialProviders: {
      google: { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET },
    },
    session: {
      // Sessão de 30 dias, renovada a cada dia de uso.
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    advanced: {
      // Atrás do Cloudflare, o IP real vem neste cabeçalho (usado no rate limit do Better Auth).
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
    },
  });
}
