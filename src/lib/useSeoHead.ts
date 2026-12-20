import { useEffect } from 'react';
import { routeMeta, routeSchema } from './routeHead';
import type { RouteSeoConfig } from './seoConfig';

export function useSeoHead(config?: RouteSeoConfig) {
  useEffect(() => {
    if (!config) return;

    document.title = config.title;
    for (const [attribute, name, content] of routeMeta(config)) {
      let meta = document.head.querySelector(`meta[${attribute}="${name}"]`);
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute(attribute, name);
        document.head.append(meta);
      }
      meta.setAttribute('content', content);
    }

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.append(canonical);
    }
    canonical.setAttribute('href', config.canonicalUrl);

    let schema = document.getElementById('route-schema');
    if (!schema) {
      schema = document.createElement('script');
      schema.id = 'route-schema';
      schema.setAttribute('type', 'application/ld+json');
      document.head.append(schema);
    }
    schema.textContent = JSON.stringify(routeSchema(config));

    const { gtag } = window as Window & { gtag?: (...args: unknown[]) => void };
    if (typeof gtag === 'function') {
      gtag('event', 'page_view', {
        page_title: config.title,
        page_location: config.canonicalUrl,
        page_path: config.path,
      });
    }
  }, [config]);
}
