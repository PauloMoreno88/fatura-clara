import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { Layout } from './components/Layout';
import { Provedores } from './components/Provedores';
import { iniciarAnalytics } from './lib/analytics';
import { PaginaComoFunciona } from './pages/PaginaComoFunciona';

iniciarAnalytics();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provedores>
      <Layout>
        <PaginaComoFunciona />
      </Layout>
    </Provedores>
  </StrictMode>
);
