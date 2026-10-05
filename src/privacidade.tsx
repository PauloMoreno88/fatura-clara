import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { Layout } from './components/Layout';
import { Provedores } from './components/Provedores';
import { iniciarAnalytics } from './lib/analytics';
import { PaginaPrivacidade } from './pages/PaginaPrivacidade';

iniciarAnalytics();

/** Entrada da página estática. Ver comentário em `App.tsx` sobre a decisão. */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provedores>
      <Layout>
        <PaginaPrivacidade />
      </Layout>
    </Provedores>
  </StrictMode>
);
