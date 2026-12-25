import { renderToStaticMarkup } from 'react-dom/server';
import { AuthLayout } from '../src/screens/AuthLayout';
import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync('dist/index.html', 'utf8');
const shell = renderToStaticMarkup(
  <AuthLayout>
    <div role="status">
      <span className="sr-only">Carregando ambiente de estudos…</span>
      <div className="grid gap-4 motion-safe:animate-pulse" aria-hidden="true">
        <div className="mx-auto mb-2 h-8 w-48 max-w-full rounded bg-fg/10" />
        <div className="h-11 rounded-lg bg-fg/10" />
        <div className="h-14 rounded-lg bg-fg/10" />
        <div className="h-14 rounded-lg bg-fg/10" />
        <div className="h-11 rounded-lg bg-primary/20" />
      </div>
    </div>
  </AuthLayout>,
);
const root = '<div id="root"></div>';
if (!html.includes(root)) throw new Error('Elemento raiz ausente no HTML.');
writeFileSync('dist/index.html', html.replace(root, () => `<div id="root">${shell}</div>`));
