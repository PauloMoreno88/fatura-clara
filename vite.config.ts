import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // O login usa cookie e redirecionamento do Google: precisa de uma origem só.
    // Em dev, /api/* é repassado ao Worker (wrangler pages dev) na 8788.
    proxy: { '/api': 'http://localhost:8788' },
  },
  build: {
    rollupOptions: {
      // Duas entradas: a aplicação (fluxo por estado, sem URLs) e a página
      // estática de privacidade, que precisa de endereço próprio para SEO.
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        privacidade: resolve(import.meta.dirname, 'privacidade.html'),
        comoFunciona: resolve(import.meta.dirname, 'como-funciona.html'),
      },
    },
  },
});
