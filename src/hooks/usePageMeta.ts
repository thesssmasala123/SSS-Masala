import { useEffect } from 'react';
import { SITE_CONFIG } from '../config/site';

interface PageMetaOptions {
  title: string;
  description: string;
  canonicalPath?: string;
  image?: string;
  ogType?: 'website' | 'product';
  noIndex?: boolean;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

function updateMetaTag(
  selector: string,
  attributeName: 'name' | 'property',
  key: string,
  content: string,
) {
  let tag = document.querySelector<HTMLMetaElement>(selector);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attributeName, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function updateCanonicalLink(href: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function resolveAbsoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${SITE_CONFIG.siteUrl}${normalizedPath}`;
}

export function usePageMeta({
  title,
  description,
  canonicalPath,
  image,
  ogType = 'website',
  noIndex = false,
  jsonLd,
}: PageMetaOptions): void {
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const fullTitle = `${title} | ${SITE_CONFIG.brandName}`;
    const routePath =
      canonicalPath ??
      (typeof window !== 'undefined' && window.location.pathname ? window.location.pathname : '/');
    const canonicalUrl = resolveAbsoluteUrl(routePath);
    const ogImageUrl = resolveAbsoluteUrl(
      image && !image.startsWith('data:') ? image : '/images/sss-brand-logo.jpg',
    );
    const robotsDirective = noIndex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large';

    document.title = fullTitle;
    updateCanonicalLink(canonicalUrl);
    updateMetaTag('meta[name="description"]', 'name', 'description', description);
    updateMetaTag('meta[name="robots"]', 'name', 'robots', robotsDirective);

    updateMetaTag('meta[property="og:type"]', 'property', 'og:type', ogType);
    updateMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    updateMetaTag('meta[property="og:title"]', 'property', 'og:title', fullTitle);
    updateMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
    updateMetaTag('meta[property="og:image"]', 'property', 'og:image', ogImageUrl);

    updateMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
    updateMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    updateMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', ogImageUrl);

    const scriptId = 'sss-page-jsonld';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (serializedJsonLd) {
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.type = 'application/ld+json';
        scriptEl.id = scriptId;
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = serializedJsonLd;
    } else if (scriptEl) {
      scriptEl.remove();
    }
  }, [title, description, canonicalPath, image, ogType, noIndex, serializedJsonLd]);
}
