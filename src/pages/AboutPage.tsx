import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { InlineMessage } from '../components/ui/InlineMessage';
import { SITE_CONFIG } from '../config/site';
import { BRAND_PILLARS } from '../data/content';
import { usePageMeta } from '../hooks/usePageMeta';
import { getAllCategories } from '../services/catalogueService';

export function AboutPage() {
  usePageMeta({
    title: 'About Us',
    description:
      'Learn about the SSS Masala & Pickles concept, product range, and quality principles.',
  });

  const categories = getAllCategories();

  return (
    <div className="container section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'About Us' }]} />

      <div className="prose-page">
        <h1>About {SITE_CONFIG.brandName}</h1>
        <p style={{ fontSize: 'var(--text-lg)', color: 'var(--color-text-muted)' }}>
          {SITE_CONFIG.brandPromise}
        </p>

        <InlineMessage
          tone="info"
          title="Brand Story Template (Version 1 Placeholder)"
          className="section"
        >
          This page provides the storefront structure for your verified business story, sourcing practices, and FSSAI/regulatory details prior to commercial launch. No unverified history or certifications are claimed here.
        </InlineMessage>

        <div
          style={{
            marginBlock: 'var(--space-6)',
            borderRadius: 'var(--radius-xl)',
            overflow: 'hidden',
            border: '1px solid var(--color-border)',
          }}
        >
          <img
            src="/images/hero/spice-craft.jpg"
            alt="Stone mortar and pestle with whole spices"
            width={1376}
            height={768}
            style={{ width: '100%', height: 'auto', objectFit: 'cover' }}
          />
        </div>

        <h2>Product Philosophy &amp; Quality Principles</h2>
        <p>
          Indian home cooking relies on dependable everyday spices—from bright turmeric and chilli powders to balanced regional masala blends and tangy traditional pickles. Our storefront prioritises honest, structured product presentation so cooks know exact pack weights, ingredient lists, and storage tips upfront.
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 'var(--space-4)',
            marginBlock: 'var(--space-6)',
          }}
        >
          {BRAND_PILLARS.map((pillar) => (
            <div
              key={pillar.title}
              style={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md)',
                padding: 'var(--space-4)',
              }}
            >
              <h3 style={{ fontSize: 'var(--text-base)', marginBottom: 'var(--space-1)' }}>
                {pillar.title}
              </h3>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
                {pillar.description}
              </p>
            </div>
          ))}
        </div>

        <h2>Explore Our Four Core Categories</h2>
        <ul style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-3)' }}>
          {categories.map((cat) => (
            <li
              key={cat.slug}
              style={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md)',
                padding: 'var(--space-4)',
              }}
            >
              <strong>{cat.name}:</strong> {cat.shortDescription}{' '}
              <Button to={`/category/${cat.slug}`} variant="ghost" size="sm">
                Browse {cat.name}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
