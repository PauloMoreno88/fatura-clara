import { createAuthClient } from 'better-auth/react';

/**
 * Cliente de autenticação (login com Google). O login é opcional: o app inteiro
 * funciona sem sessão. Em dev, o Vite repassa `/api/*` ao Worker (mesma origem).
 */
export const authCliente = createAuthClient();

export const { useSession } = authCliente;

export function entrarComGoogle(): Promise<unknown> {
  return authCliente.signIn.social({ provider: 'google', callbackURL: '/' });
}

export function sair(): Promise<unknown> {
  return authCliente.signOut();
}
