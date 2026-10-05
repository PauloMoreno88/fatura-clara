import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { Provedores } from './components/Provedores';
import { iniciarAnalytics } from './lib/analytics';
import App from './App';
import './print.css';

iniciarAnalytics();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provedores>
      <App />
    </Provedores>
  </StrictMode>
);
