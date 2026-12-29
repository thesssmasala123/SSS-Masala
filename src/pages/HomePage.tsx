import { ArrowDown, ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductGrid } from '../components/store/ProductGrid';
import { Button } from '../components/ui/Button';
import { useCatalogue } from '../context/CatalogueContext';
import { DEFAULT_STORE_SETTINGS, useSiteSettings } from '../context/SiteSettingsContext';
import { usePageMeta } from '../hooks/usePageMeta';
import styles from './HomePage.module.css';

const HERO_SLIDE_INTERVAL_MS = 2800;

const HERO_PRODUCT_BANNER_SLUGS = new Set([
  'mirchi-powder',
  'coriander-powder',
  'turmeric-powder',
  'coconut-powder',
  'rasam-powder',
  'sambar-powder',
  'biryani-masala',
  'tamarind-leaves-powder',
  'groundnut-seeds-powder',
  'pappula-talimpu-powder',
  'ginger-garlic-paste',
  'dosa-batter',
  'idli-batter',
  'mango-pickle',
  'tomato-pickle',
  'lemon-pickle',
  'chicken-pickle',
]);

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
      'Explore all THE SSS MASALA & KIRANA spice powders, masalas, podis, fresh batters, ginger-garlic paste, and pickles.',
  });

  const { categories, products: allProducts, getBestSellers, queryProducts } = useCatalogue();
  const { settings } = useSiteSettings();
  const heroSlides =
    settings.heroSlides.length > 0 ? settings.heroSlides : DEFAULT_STORE_SETTINGS.heroSlides;

  // Classic auto-sliding single-product showcase index (cycles all store products)
  const [slideIdx, setSlideIdx] = useState(0);

  // Category filter tab for the full product grid below the banner
  const [activeTab, setActiveTab] = useState<string>('all');

  const productCount = Math.max(allProducts.length, 1);
  const safeProductIdx = slideIdx % productCount;
  const currentProduct = allProducts[safeProductIdx];
  const currentSlide = heroSlides[slideIdx % heroSlides.length];
  const heroImageSrc = currentProduct
    ? HERO_PRODUCT_BANNER_SLUGS.has(currentProduct.slug)
      ? `/images/hero/products/${currentProduct.slug}.jpg`
      : currentProduct.image
    : '';

  // Continuously auto-advance one product at a time every 2.8 seconds
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % productCount);
    }, HERO_SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [productCount]);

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
          <h1 id="hero-heading" className="sr-only">
            {currentSlide.headline}
          </h1>

          {currentProduct && (
            <Link
              key={currentProduct.id}
              to={`/product/${currentProduct.slug}`}
              aria-label={`View ${currentProduct.name}`}
              className={styles.heroMediaLink}
            >
              <img
                src={heroImageSrc}
                alt={currentProduct.name}
                className={`${styles.heroBgImg} ${styles.heroBgSlideNext}`}
                width={1376}
                height={768}
                loading="eager"
              />
            </Link>
          )}
          <div className={styles.heroOverlay} aria-hidden="true" />

          <div className={styles.heroContentWrap}>
            <div className={styles.dots} aria-hidden="true">
              {allProducts.map((product, idx) => (
                <span
                  key={product.id}
                  className={`${styles.dotIndicator} ${
                    idx === safeProductIdx ? styles.dotActive : ''
                  }`}
                />
              ))}
            </div>
            <a href="#all-products-section" className={styles.scrollCueBtn}>
              <span>Browse All {allProducts.length} Products</span>
              <ArrowDown size={16} aria-hidden="true" />
            </a>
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
