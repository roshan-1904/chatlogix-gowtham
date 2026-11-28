import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@chatlogix/auth';
import { authApi } from './lib/auth';
import App from './App';
import '@fontsource/poppins/300.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/800.css';
import './i18n';
import './index.css';
import '@chatlogix/design-tokens/form-controls.css';
import '@chatlogix/design-tokens/scrollbars.css';
import '@chatlogix/design-tokens/brand-theme.css';
import { installTouchDragScroll } from '@chatlogix/utils';

installTouchDragScroll();

// Suppress benign browser extension message channel disconnections in console
window.addEventListener('unhandledrejection', (event) => {
  const reason: unknown = event.reason;
  const msg =
    reason instanceof Error
      ? reason.message
      : typeof reason === 'object' && reason !== null && 'message' in reason
        ? String((reason as { message: unknown }).message)
        : String(reason ?? '');
  if (
    msg.includes('A listener indicated an asynchronous response') ||
    msg.includes('message channel closed before a response was received')
  ) {
    event.preventDefault();
  }
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider api={authApi}>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);

