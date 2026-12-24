import { renderToStaticMarkup } from 'react-dom/server';
import { AuthHero } from '../src/screens/AuthHero';
import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync('dist/index.html', 'utf8');
const shell = renderToStaticMarkup(
  <main className="auth-screen text-fg">
    <AuthHero />
    <div className="auth-access" role="status">
      <div className="auth-access-inner">
        <span className="sr-only">Carregando ambiente de estudos…</span>
        <div className="space-y-6 motion-safe:animate-pulse" aria-hidden="true">
          <div className="h-9 w-2/3 rounded bg-fg/10" />
          <div className="h-5 w-4/5 rounded bg-fg/10" />
          <div className="h-12 rounded-xl bg-fg/10" />
          <div className="h-16 rounded-xl bg-fg/10" />
          <div className="h-16 rounded-xl bg-fg/10" />
          <div className="h-12 rounded-xl bg-primary/20" />
        </div>
      </div>
    </div>
  </main>,
);
const root = '<div id="root"></div>';
if (!html.includes(root)) throw new Error('Elemento raiz ausente no HTML.');
writeFileSync('dist/index.html', html.replace(root, () => `<div id="root">${shell}</div>`));
