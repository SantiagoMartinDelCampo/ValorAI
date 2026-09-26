/**
 * Compila la landing (landing/App.jsx) a:
 *   public/landing.js   — bundle de producción minificado (React incluido)
 *   public/landing.html — HTML prerenderizado (SEO + primer pintado sin JS)
 *   public/robots.txt, public/sitemap.xml
 *
 * NEXT_PUBLIC_SITE_URL define el dominio canónico (default https://valorai.mx).
 *
 * Corre automáticamente en `predev` y `prebuild`.
 */
import { build } from 'esbuild';
import { createHash } from 'crypto';
import { mkdir, readFile, rm, writeFile } from 'fs/promises';
import path from 'path';
import { pathToFileURL } from 'url';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const r = (...p) => path.join(root, ...p);

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://valorai.mx').replace(/\/$/, '');

const shared = {
  jsx: 'automatic',
  loader: { '.jsx': 'jsx' },
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
};

const client = await build({
  ...shared,
  stdin: {
    contents: `
      import { createRoot } from 'react-dom/client';
      import App from './App.jsx';
      createRoot(document.getElementById('root')).render(<App />);
    `,
    resolveDir: r('landing'),
    loader: 'jsx',
  },
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2019'],
  write: false,
});
const js = client.outputFiles[0].contents;
await writeFile(r('public/landing.js'), js);

// Dentro del proyecto para que Node resuelva react/react-dom desde node_modules.
const tmp = r('node_modules/.cache/landing');
await mkdir(tmp, { recursive: true });
try {
  const ssrFile = path.join(tmp, 'ssr.mjs');
  await build({
    ...shared,
    stdin: {
      contents: `
        import { renderToString } from 'react-dom/server';
        import App from './App.jsx';
        export const html = () => renderToString(<App />);
      `,
      resolveDir: r('landing'),
      loader: 'jsx',
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    outfile: ssrFile,
  });
  const { html } = await import(pathToFileURL(ssrFile).href);

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'ValorAI',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web, iOS, Android',
    url: siteUrl,
    description:
      'Valuaciones de propiedades con IA, CRM de leads y reportes PDF para agentes y brokers inmobiliarios en México.',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'MXN', description: 'Prueba gratis de 14 días' },
  });

  const hash = createHash('sha256').update(js).digest('hex').slice(0, 10);
  const i18nHash = createHash('sha256')
    .update(await readFile(r('public/landing.i18n.js')))
    .digest('hex')
    .slice(0, 10);
  const template = await readFile(r('landing/template.html'), 'utf8');
  const page = template
    .replace('<!--APP-->', html())
    .replace('<!--HASH-->', hash)
    .replace('<!--I18N_HASH-->', i18nHash)
    .replace('<!--JSONLD-->', jsonLd)
    .replaceAll('<!--SITE_URL-->', siteUrl);
  await writeFile(r('public/landing.html'), page);

  const publicPaths = ['/', '/pricing', '/auth/signup', '/privacy', '/terms'];
  await writeFile(
    r('public/sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${publicPaths.map(p => `  <url><loc>${siteUrl}${p === '/' ? '/' : p}</loc></url>`).join('\n')}
</urlset>
`
  );
  const privatePaths = ['/api/', '/admin', '/dashboard', '/valuations', '/crm', '/settings', '/market', '/matching', '/social', '/documents', '/opportunities'];
  await writeFile(
    r('public/robots.txt'),
    `User-agent: *
Allow: /
${privatePaths.map(p => `Disallow: ${p}`).join('\n')}

Sitemap: ${siteUrl}/sitemap.xml
`
  );

  console.log(`landing: ${(js.length / 1024).toFixed(0)} KB js, ${(page.length / 1024).toFixed(0)} KB html`);
} finally {
  await rm(tmp, { recursive: true, force: true });
}
