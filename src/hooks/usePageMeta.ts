import { useEffect } from 'react';
import { SITE_CONFIG } from '../config/site';

interface PageMetaOptions {
  title: string;
  description: string;
}

function updateMetaTag(selector: string, attributeName: 'name' | 'property', key: string, content: string) {
  let tag = document.querySelector<HTMLMetaElement>(selector);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attributeName, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

export function usePageMeta({ title, description }: PageMetaOptions): void {
  useEffect(() => {
    const fullTitle = `${title} | ${SITE_CONFIG.brandName}`;
    document.title = fullTitle;
    updateMetaTag('meta[name="description"]', 'name', 'description', description);
    updateMetaTag('meta[property="og:title"]', 'property', 'og:title', fullTitle);
    updateMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  }, [title, description]);
}
