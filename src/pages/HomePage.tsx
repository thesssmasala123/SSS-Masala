import { ArrowDown, ArrowRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductGrid } from '../components/store/ProductGrid';
import { Button } from '../components/ui/Button';
import { useCatalogue } from '../context/CatalogueContext';
import { DEFAULT_STORE_SETTINGS, useSiteSettings } from '../context/SiteSettingsContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { formatINR } from '../utils/formatCurrency';
import styles from './HomePage.module.css';

const HERO_SLIDE_INTERVAL_MS = 2800;

const HERO_PRODUCT_SLUGS_BY_SLIDE = [
  ['mirchi-powder', 'sambar-powder', 'chicken-pickle'],
  ['dosa-batter', 'ginger-garlic-paste', 'idli-batter'],
  ['biryani-masala', 'rasam-powder', 'turmeric-powder'],
  ['mango-pickle', 'tomato-pickle', 'lemon-pickle'],
] as const;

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

  // Classic auto-sliding product showcase state
  const [slideIdx, setSlideIdx] = useState(0);

  // Category filter tab for the full product grid below the banner
  const [activeTab, setActiveTab] = useState<string>('all');

  const slideCount = Math.max(heroSlides.length, HERO_PRODUCT_SLUGS_BY_SLIDE.length);
  const safeSlideIdx = slideIdx % slideCount;
  const currentSlide = heroSlides[safeSlideIdx % heroSlides.length];

  // Continuously auto-advance sliding product showcase every 2.8 seconds
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slideCount);
    }, HERO_SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [slideCount]);

  const currentShowcaseProducts = useMemo(() => {
    const slugGroup =
      HERO_PRODUCT_SLUGS_BY_SLIDE[safeSlideIdx % HERO_PRODUCT_SLUGS_BY_SLIDE.length];
    const matched = slugGroup
      .map((slug) => allProducts.find((p) => p.slug === slug))
      .filter((p): p is (typeof allProducts)[number] => Boolean(p));

    if (matched.length === 3) return matched;
    const offset = (safeSlideIdx * 3) % Math.max(allProducts.length, 1);
    const wrapped = [...allProducts.slice(offset), ...allProducts.slice(0, offset)];
    return wrapped.slice(0, 3);
  }, [allProducts, safeSlideIdx]);

  const displayedProducts =
    activeTab === 'all'
      ? allProducts
      : activeTab === 'bestsellers'
        ? getBestSellers(12)
        : queryProducts({ category: activeTab, sort: 'featured' });

  return (
    <>
      <section className={styles.heroSection} aria-labelledby="hero-heading">
        <div className={`container ${styles.heroSlide}`}>
          <h1 id="hero-heading" className="sr-only">
            {currentSlide.headline}
          </h1>

          <div
            key={safeSlideIdx}
            className={styles.heroShowcaseGrid}
            aria-label="Featured store product showcase"
          >
            {currentShowcaseProducts.map((product, cardIdx) => (
              <Link
                key={product.id}
                to={`/product/${product.slug}`}
                className={`${styles.heroProductCard} ${
                  cardIdx === 1 ? styles.heroProductFeatured : ''
                } ${cardIdx === 2 ? styles.heroProductDesktopOnly : ''}`}
              >
                <div className={styles.heroProductImgFrame}>
                  <img
                    src={product.image}
                    alt={product.name}
                    className={styles.heroProductImg}
                    width={420}
                    height={420}
                    loading="eager"
                  />
                </div>
                <div className={styles.heroProductCaption}>
                  <span className={styles.heroProductName}>{product.name}</span>
                  <span className={`tabular-nums ${styles.heroProductPrice}`}>
                    {formatINR(product.price)}
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <div className={styles.heroFooterRow}>
            <div className={styles.dots} aria-hidden="true">
              {Array.from({ length: slideCount }).map((_, idx) => (
                <span
                  key={idx}
                  className={`${styles.dotIndicator} ${
                    idx === safeSlideIdx ? styles.dotActive : ''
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
