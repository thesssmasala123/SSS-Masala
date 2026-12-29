import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { FAQ_ITEMS } from '../data/content';
import { SITE_CONFIG } from '../config/site';
import { usePageMeta } from '../hooks/usePageMeta';
import styles from './FaqPage.module.css';

export function FaqPage() {
  usePageMeta({
    title: 'Frequently Asked Questions',
    description:
      'Answers on storing Indian spice powders, masalas, fresh batters, and pickles, pack sizes, and ordering from THE SSS MASALA & KIRANA.',
    canonicalPath: '/faq',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
      url: `${SITE_CONFIG.siteUrl}/faq`,
    },
  });

  const [openIds, setOpenIds] = useState<string[]>([FAQ_ITEMS[0].id]);

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="container section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'FAQ' }]} />

      <div className="prose-page">
        <h1>Frequently Asked Questions</h1>
        <p style={{ color: 'var(--color-text-muted)' }}>
          Practical pantry care tips and information about this Version 1 demonstration storefront.
        </p>

        <div className={styles.list}>
          {FAQ_ITEMS.map((item) => {
            const isOpen = openIds.includes(item.id);
            return (
              <div key={item.id} className={styles.item}>
                <button
                  type="button"
                  className={styles.trigger}
                  aria-expanded={isOpen}
                  aria-controls={`panel-${item.id}`}
                  onClick={() => toggleItem(item.id)}
                >
                  <span>{item.question}</span>
                  {isOpen ? (
                    <ChevronUp size={18} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={18} aria-hidden="true" />
                  )}
                </button>
                {isOpen && (
                  <div id={`panel-${item.id}`} className={styles.answer}>
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 'var(--space-8)', display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          <Button to="/shop">Explore Products</Button>
          <Button to="/contact" variant="secondary">
            Contact Us (Demo)
          </Button>
        </div>
      </div>
    </div>
  );
}
