import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Elemento root não encontrado no documento.');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if (import.meta.env.PROD) {
  const observe = async () => {
    const { onLCP, onCLS, onINP } = await import('web-vitals');
    const report = ({ name, value }: { name: string; value: number }) => {
      navigator.sendBeacon?.('/api/vitals', JSON.stringify({ name, value }));
    };
    onLCP(report);
    onCLS(report);
    onINP(report);
  };
  if (document.readyState === 'complete') void observe();
  else window.addEventListener('load', observe, { once: true });
}
