import { ArrowRight } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { CategoryCard } from '../components/store/CategoryCard';
import { ProductGrid } from '../components/store/ProductGrid';
import { Button } from '../components/ui/Button';
import { InlineMessage } from '../components/ui/InlineMessage';
import { SITE_CONFIG } from '../config/site';
import {
  BRAND_PILLARS,
  HOME_OFFERS,
  SAMPLE_TESTIMONIALS,
} from '../data/content';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  getAllCategories,
  getBestSellers,
  getFeaturedProducts,
} from '../services/catalogueService';
import { isValidEmail } from '../utils/validators';
import styles from './HomePage.module.css';

export function HomePage() {
  usePageMeta({
    title: 'Indian Masalas, Spices & Pickles (Demo Storefront)',
    description:
      'Explore flavourful Indian masalas, spice powders, whole spices, and traditional pickles on our static demonstration storefront.',
  });

  const categories = getAllCategories();
  const bestSellers = getBestSellers(4);
  const featuredPicks = getFeaturedProducts(8)
    .filter((item) => !bestSellers.some((best) => best.id === item.id))
    .slice(0, 4);

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const [newsletterSubmitted, setNewsletterSubmitted] = useState(false);

  const handleNewsletterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValidEmail(newsletterEmail)) {
      setNewsletterError('Please enter a valid email address for the demo preview.');
      setNewsletterSubmitted(false);
      return;
    }
    setNewsletterError('');
    setNewsletterSubmitted(true);
    setNewsletterEmail('');
  };

  return (
    <>
      <section className={styles.hero} aria-labelledby="hero-heading">
        <div className={`container ${styles.heroGrid}`}>
          <div>
            <span className={styles.eyebrow}>{SITE_CONFIG.heroCopy.eyebrow}</span>
            <h1 id="hero-heading" className={styles.heroTitle}>
              {SITE_CONFIG.heroCopy.headline}
            </h1>
            <p className={styles.heroSubtitle}>{SITE_CONFIG.heroCopy.supportingLine}</p>
            <div className={styles.heroActions}>
              <Button to="/shop" size="lg">
                {SITE_CONFIG.heroCopy.primaryCtaLabel}
                <ArrowRight size={18} aria-hidden="true" />
              </Button>
              <Button to="/category/pickles" variant="secondary" size="lg">
                {SITE_CONFIG.heroCopy.secondaryCtaLabel}
              </Button>
            </div>
          </div>

          <div className={styles.heroMedia}>
            <img
              src="/images/hero/pantry-hero.jpg"
              alt="Assorted Indian masalas, spices in brass bowls, and traditional glass pickle jars on cream linen"
              className={styles.heroImg}
              width={1376}
              height={768}
              loading="eager"
            />
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="categories-heading">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 id="categories-heading" className="section-title">
                Shop by Category
              </h2>
              <p className="section-subtitle">
                Browse everyday spice blends, single powders, whole spices, traditional pickles, and starter bundles.
              </p>
            </div>
            <Button to="/shop" variant="ghost">
              View All Products <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>

          <div className="category-grid">
            {categories.map((category) => (
              <CategoryCard key={category.slug} category={category} />
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="bestsellers-heading">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 id="bestsellers-heading" className="section-title">
                Best Sellers (Sample Favourites)
              </h2>
              <p className="section-subtitle">
                Popular pantry essentials with transparent pack sizes and illustrative INR pricing.
              </p>
            </div>
            <Button to="/shop" variant="secondary" size="sm">
              Browse Full Catalogue
            </Button>
          </div>

          <ProductGrid products={bestSellers} />
        </div>
      </section>

      <section className={`section ${styles.offersBand}`} aria-labelledby="offers-heading">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 id="offers-heading" className="section-title">
                Curated Combos &amp; Sample Offers
              </h2>
              <p className="section-subtitle">
                Handpicked pantry bundles and pickle tasting collections designed for Indian home kitchens.
              </p>
            </div>
            <Button to="/category/combo-packs" variant="ghost">
              Explore Combos <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>

          <div className={styles.offersGrid}>
            {HOME_OFFERS.map((offer) => (
              <article key={offer.id} className={styles.offerCard}>
                <span className={styles.offerBadge}>{offer.badge}</span>
                <h3 className={styles.offerTitle}>{offer.title}</h3>
                <p className={styles.offerDesc}>{offer.description}</p>
                <Button to={offer.ctaTo} variant="secondary" size="sm">
                  {offer.ctaLabel}
                </Button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {featuredPicks.length > 0 && (
        <section className="section" aria-labelledby="featured-heading">
          <div className="container">
            <div className="section-header">
              <div>
                <h2 id="featured-heading" className="section-title">
                  Featured Pantry Selection
                </h2>
                <p className="section-subtitle">
                  Regional blends, aromatic whole pods, and curated boxes from the sample catalogue.
                </p>
              </div>
              <Button to="/shop" variant="ghost">
                See All 26 Items <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </div>
            <ProductGrid products={featuredPicks} />
          </div>
        </section>
      )}

      <section className="section" aria-labelledby="brand-promise-heading">
        <div className={`container ${styles.storyGrid}`}>
          <div className={styles.storyMedia}>
            <img
              src="/images/hero/spice-craft.jpg"
              alt="Stone mortar and pestle surrounded by cinnamon, star anise, cloves, cardamom, and peppercorns"
              loading="lazy"
              width={1376}
              height={768}
            />
          </div>

          <div>
            <h2 id="brand-promise-heading" className="section-title">
              Thoughtful Indian Pantry Essentials
            </h2>
            <p className="section-subtitle">{SITE_CONFIG.brandPromise}</p>

            <div className={styles.pillarsGrid}>
              {BRAND_PILLARS.map((pillar) => (
                <div key={pillar.title} className={styles.pillarCard}>
                  <h3 className={styles.pillarTitle}>{pillar.title}</h3>
                  <p className={styles.pillarDesc}>{pillar.description}</p>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 'var(--space-6)' }}>
              <Button to="/about" variant="secondary">
                Read Our Brand Philosophy
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className={`section ${styles.quotesBand}`} aria-labelledby="quotes-heading">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 id="quotes-heading" className="section-title">
                Sample Customer Feedback
              </h2>
              <p className="section-subtitle">
                Illustrative placeholder quotes demonstrating layout; replace with verified reviews after launch.
              </p>
            </div>
          </div>

          <div className={styles.quotesGrid}>
            {SAMPLE_TESTIMONIALS.map((item) => (
              <figure key={item.id} className={styles.quoteCard} style={{ margin: 0 }}>
                <blockquote style={{ margin: 0 }}>
                  <p className={styles.quoteSampleTag}>{item.sampleLabel}</p>
                  <p className={styles.quoteText} style={{ marginTop: 'var(--space-2)' }}>
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </blockquote>
                <figcaption>
                  <p className={styles.quoteAuthor}>{item.author}</p>
                  <p className={styles.quoteLoc}>{item.location}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="newsletter-heading">
        <div className="container">
          <div className={styles.newsletterBox}>
            <div>
              <h2 id="newsletter-heading" className="section-title">
                Seasonal Pickle &amp; Spice Updates (UI Preview)
              </h2>
              <p className="section-subtitle">
                Preview our newsletter signup layout. No email address is stored or sent in this static Version 1 demo.
              </p>
            </div>

            <div>
              {newsletterSubmitted ? (
                <InlineMessage tone="success" title="Demo Signup Confirmed">
                  Preview feedback only — no email address was saved or transmitted to a mailing list.
                </InlineMessage>
              ) : (
                <form className={styles.newsletterForm} onSubmit={handleNewsletterSubmit} noValidate>
                  <label htmlFor="home-newsletter-email" className="sr-only">
                    Email address for demo newsletter preview
                  </label>
                  <input
                    id="home-newsletter-email"
                    type="email"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={styles.newsletterInput}
                  />
                  <Button type="submit">Preview Subscribe</Button>
                  {newsletterError && (
                    <p className={styles.newsletterError} role="alert">
                      {newsletterError}
                    </p>
                  )}
                  <p className={styles.newsletterNote}>
                    Static demo UI only — your email is not submitted anywhere.
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
