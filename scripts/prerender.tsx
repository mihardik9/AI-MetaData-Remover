import { readFile, writeFile } from 'node:fs/promises';
import { renderToString } from 'react-dom/server';
import App, { NotFound } from '../src/App';
import { RouterProvider } from '../src/lib/router';
import { SEO_ROUTES, BASE_CANONICAL_DOMAIN } from '../src/lib/seoConfig';
import { routeMeta, routeSchema } from '../src/lib/routeHead';

const output = new URL('../dist/', import.meta.url);
const template = await readFile(new URL('index.html', output), 'utf8');
const preview = process.env.VERCEL_ENV === 'preview' || process.env.VERCEL_ENV === 'development';
const robots = preview ? 'noindex, nofollow' : 'index, follow, max-image-preview:large';

function escape(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function page(title: string, head: string, body: string, hydrate: boolean) {
  return template
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escape(title)}</title>`)
    .replace('<!-- ROUTE_HEAD -->', () => head)
    .replace('<div id="root"></div>', () => `<div id="root"${hydrate ? ' data-prerendered' : ''}>${body}</div>`);
}

const routes = Object.values(SEO_ROUTES);
for (const route of routes) {
  const metadata = routeMeta(route).map(([attribute, name, value]) =>
    `<meta ${attribute}="${name}" content="${escape(value)}">`,
  );
  const schema = JSON.stringify(routeSchema(route)).replaceAll('<', '\\u003c');
  const head = [
    ...metadata,
    `<meta name="robots" content="${robots}">`,
    `<link rel="canonical" href="${escape(route.canonicalUrl)}">`,
    `<script id="route-schema" type="application/ld+json">${schema}</script>`,
  ].join('\n    ');
  const body = renderToString(<RouterProvider initialPath={route.path}><App /></RouterProvider>);
  const filename = route.path === '/' ? 'index.html' : `${route.path.slice(1)}.html`;
  await writeFile(new URL(filename, output), page(route.title, head, body, true));
}

const notFound = page('Page not found | AIremover', '<meta name="robots" content="noindex">', renderToString(<NotFound />), false)
  .replace(/<script type="module"[^>]*><\/script>/g, '');
await writeFile(new URL('404.html', output), notFound);

const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n'
  + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + routes.map(({ canonicalUrl }) => `  <url><loc>${escape(canonicalUrl)}</loc></url>`).join('\n')
  + '\n</urlset>\n';
await writeFile(new URL('sitemap.xml', output), sitemap);
await writeFile(new URL('robots.txt', output), `User-agent: *\nAllow: /\n\nSitemap: ${BASE_CANONICAL_DOMAIN}/sitemap.xml\n`);
