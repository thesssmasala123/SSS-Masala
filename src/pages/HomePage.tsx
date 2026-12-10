import { ArrowDown, ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ProductGrid } from '../components/store/ProductGrid';
import { Button } from '../components/ui/Button';
import { useCatalogue } from '../context/CatalogueContext';
import { DEFAULT_STORE_SETTINGS, useSiteSettings } from '../context/SiteSettingsContext';
import { usePageMeta } from '../hooks/usePageMeta';
import styles from './HomePage.module.css';

const HERO_SLIDE_INTERVAL_MS = 2800;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function HomePage() {
  usePageMeta({
    title: 'Indian Masalas, Spices & Pickles',
    description:
      'Explore all SSS Masala & Pickles spice powders, masalas, podis, fresh batters, ginger-garlic paste, and pickles.',
  });

  const { categories, products: allProducts, getBestSellers, queryProducts } = useCatalogue();
  const { settings } = useSiteSettings();
  const heroSlides =
    settings.heroSlides.length > 0 ? settings.heroSlides : DEFAULT_STORE_SETTINGS.heroSlides;

  // Full-page hero automatic slideshow state
  const [slideIdx, setSlideIdx] = useState(0);

  // Category filter tab for the full product grid below the banner
  const [activeTab, setActiveTab] = useState<string>('all');

  const safeSlideIdx = slideIdx % heroSlides.length;
  const currentSlide = heroSlides[safeSlideIdx];

  // Continuously auto-advance full-page hero banner every 2.8 seconds
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, HERO_SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [heroSlides.length]);

  const displayedProducts =
    activeTab === 'all'
      ? allProducts
      : activeTab === 'bestsellers'
        ? getBestSellers(12)
        : queryProducts({ category: activeTab, sort: 'featured' });

  return (
    <>
      <section className={styles.heroSection} aria-labelledby="hero-heading">
        <div className={styles.heroSlide}>
          <img
            key={currentSlide.id}
            src={currentSlide.image}
            alt={currentSlide.imageAlt}
            className={`${styles.heroBgImg} ${styles.heroBgSlideNext}`}
            width={1376}
            height={768}
            loading="eager"
          />
          <div className={styles.heroOverlay} aria-hidden="true" />

          <div className={`container ${styles.heroContentWrap}`}>
            <div key={currentSlide.id} className={styles.heroContent}>
              <span className={styles.heroEyebrow}>{currentSlide.eyebrow}</span>
              <h1 id="hero-heading" className={styles.heroTitle}>
                {currentSlide.headline}
              </h1>
              <p className={styles.heroSubtitle}>{currentSlide.description}</p>
              <div className={styles.heroActions}>
                <Button to={currentSlide.primaryTo} size="lg">
                  {currentSlide.primaryLabel}
                  <ArrowRight size={18} aria-hidden="true" />
                </Button>
                <Button
                  to={currentSlide.secondaryTo}
                  variant="secondary"
                  size="lg"
                  className={styles.heroSecondaryBtn}
                >
                  {currentSlide.secondaryLabel}
                </Button>
              </div>
            </div>

            <div className={styles.heroBottomBar}>
              <div className={styles.heroControls}>
                <span className={`${styles.slideCounter} tabular-nums`}>
                  {String(safeSlideIdx + 1).padStart(2, '0')} /{' '}
                  {String(heroSlides.length).padStart(2, '0')}
                </span>

                <div className={styles.dots} aria-hidden="true">
                  {heroSlides.map((slide, idx) => (
                    <span
                      key={slide.id}
                      className={`${styles.dotIndicator} ${
                        idx === safeSlideIdx ? styles.dotActive : ''
                      }`}
                    />
                  ))}
                </div>
              </div>

              <a href="#all-products-section" className={styles.scrollCueBtn}>
                <span>Browse All {allProducts.length} Products</span>
                <ArrowDown size={16} aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className={styles.heroProgressTrack} aria-hidden="true">
            <div
              key={currentSlide.id}
              className={styles.heroProgressBar}
              style={{ animationDuration: `${HERO_SLIDE_INTERVAL_MS}ms` }}
            />
          </div>
        </div>
      </section>

      <section id="all-products-section" className="section" aria-labelledby="all-products-heading">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 id="all-products-heading" className="section-title">
                All Products ({displayedProducts.length})
              </h2>
              <p className="section-subtitle">
                Switch pack sizes directly on any product card or filter by category below.
              </p>
            </div>
            <Button to="/shop" variant="secondary" size="sm">
              Filter &amp; Browse Shop <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>

          <div className={styles.tabsToolbar}>
            <div className={styles.tabsRow} role="tablist" aria-label="Filter products by category">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'all'}
                className={`${styles.tabBtn} ${activeTab === 'all' ? styles.tabActive : ''}`}
                onClick={() => setActiveTab('all')}
              >
                All Products ({allProducts.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'bestsellers'}
                className={`${styles.tabBtn} ${activeTab === 'bestsellers' ? styles.tabActive : ''}`}
                onClick={() => setActiveTab('bestsellers')}
              >
                Bestsellers
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === cat.slug}
                  className={`${styles.tabBtn} ${activeTab === cat.slug ? styles.tabActive : ''}`}
                  onClick={() => setActiveTab(cat.slug)}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <ProductGrid products={displayedProducts} />
        </div>
      </section>
    </>
  );
}
