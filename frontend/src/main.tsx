import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import posthog from 'posthog-js';
import App from './App';

posthog.init('phc_oMer5xFhVkTv5rqSMHUp84ksANoponrrgnNYQsBmf5rT', {
  api_host: 'https://app.posthog.com',
  persistence: 'localStorage',
  autocapture: true,
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HelmetProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </HelmetProvider>
  </StrictMode>,
);
