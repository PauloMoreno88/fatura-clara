/**
 * Analytics de pré-lançamento (seção 10).
 *
 * Usamos o Cloudflare Web Analytics: sem cookies, sem fingerprint, sem dado
 * pessoal — o único analytics coerente com a promessa de privacidade do produto
 * (e do mesmo provedor da infra). Fica DESLIGADO por padrão: só injeta o beacon
 * se `VITE_CF_ANALYTICS_TOKEN` estiver definido no build. Sem token, é no-op.
 */
export function iniciarAnalytics(): void {
  const token = import.meta.env.VITE_CF_ANALYTICS_TOKEN;
  if (!token) return;

  const script = document.createElement('script');
  script.defer = true;
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  script.setAttribute('data-cf-beacon', JSON.stringify({ token }));
  document.head.appendChild(script);
}
