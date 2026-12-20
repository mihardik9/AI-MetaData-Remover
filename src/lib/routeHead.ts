import { BASE_CANONICAL_DOMAIN, type RouteSeoConfig } from './seoConfig';

const siteUrl = `${BASE_CANONICAL_DOMAIN}/`;
const socialImage = `${BASE_CANONICAL_DOMAIN}/og-image.svg`;

export function routeMeta(config: RouteSeoConfig) {
  return [
    ['name', 'description', config.metaDescription],
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'AIremover'],
    ['property', 'og:title', config.ogTitle],
    ['property', 'og:description', config.ogDescription],
    ['property', 'og:url', config.canonicalUrl],
    ['property', 'og:image', socialImage],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', config.ogTitle],
    ['name', 'twitter:description', config.ogDescription],
    ['name', 'twitter:image', socialImage],
  ];
}

export function routeSchema(config: RouteSeoConfig) {
  const organization = `${siteUrl}#organization`;
  const website = `${siteUrl}#website`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': organization,
        name: 'AIremover',
        url: siteUrl,
        logo: `${siteUrl}favicon.svg`,
      },
      {
        '@type': 'WebSite',
        '@id': website,
        name: 'AIremover',
        url: siteUrl,
        publisher: { '@id': organization },
      },
      ...(config.activeTool === 'info' ? [] : [{
        '@type': 'WebApplication',
        name: config.h1,
        url: config.canonicalUrl,
        description: config.metaDescription,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires a modern browser with JavaScript enabled.',
        isPartOf: { '@id': website },
        offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
      }]),
      ...(config.path === '/' ? [] : [{
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
          { '@type': 'ListItem', position: 2, name: config.h1, item: config.canonicalUrl },
        ],
      }]),
    ],
  };
}
