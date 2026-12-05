import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  ShoppingBag,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageCartSection } from '../components/store/PageCartSection';
import { ProductGrid } from '../components/store/ProductGrid';
import { Button } from '../components/ui/Button';
import { SITE_CONFIG } from '../config/site';
import { useCart } from '../context/CartContext';
import { useCatalogue } from '../context/CatalogueContext';
import { useToast } from '../context/ToastContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { formatINR } from '../utils/formatCurrency';
import styles from './HomePage.module.css';

interface HeroSlide {
  id: string;
  eyebrow: string;
  headline: string;
  description: string;
  primaryLabel: string;
  primaryTo: string;
  secondaryLabel: string;
  secondaryTo: string;
  image: string;
  imageAlt: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'tradition',
    eyebrow: 'Indian Spice & Pickle Storefront',
    headline: SITE_CONFIG.heroCopy.headline,
    description: SITE_CONFIG.heroCopy.supportingLine,
    primaryLabel: SITE_CONFIG.heroCopy.primaryCtaLabel,
    primaryTo: '/shop',
    secondaryLabel: SITE_CONFIG.heroCopy.secondaryCtaLabel,
    secondaryTo: '/category/pickles',
    image: '/images/hero/pantry-hero.jpg',
    imageAlt:
      'Assorted Indian masalas, spices in brass bowls, and traditional glass pickle jars on cream linen',
  },
  {
    id: 'batters-pastes',
    eyebrow: 'Fresh Kitchen Prep',
    headline: 'Stone-Ground Batters & Ginger-Garlic Paste',
    description:
      'Skip daily grinding with crisp fermented Dosa Batter, fluffy Idli Batter, and smooth Ginger and Garlic Paste.',
    primaryLabel: 'Shop Pastes & Batters',
    primaryTo: '/category/batters-pastes',
    secondaryLabel: 'Browse Pickles',
    secondaryTo: '/category/pickles',
    image: '/images/hero/combo-offers.jpg',
    imageAlt:
      'Indian pantry jars, spices, dried red chillies, and fresh curry leaves arranged on cream linen',
  },
  {
    id: 'craft',
    eyebrow: 'Spice Powders, Masalas & Podis',
    headline: 'Vibrant Powders & Traditional Podis',
    description:
      'From Mirchi, Turmeric, and Coriander powders to Sambar, Rasam, Biryani Masala, and roasted Telugu podis.',
    primaryLabel: 'Shop Masalas & Podis',
    primaryTo: '/category/masalas',
    secondaryLabel: 'Shop Spice Powders',
    secondaryTo: '/category/spice-powders',
    image: '/images/hero/spice-craft.jpg',
    imageAlt:
      'Stone mortar and pestle surrounded by spices, cinnamon, cloves, cardamom, and curry leaves',
  },
];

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

  const { addItem, totalItems } = useCart();
  const { showToast } = useToast();
  const { categories, products: allProducts, queryProducts } = useCatalogue();

  // Hero background banner state
  const [slideIdx, setSlideIdx] = useState(0);

  // Dynamic Hero Product Spotlight Slider (cycles through all products)
  const [productSlideIdx, setProductSlideIdx] = useState(0);
  const [productSlideDir, setProductSlideDir] = useState<'next' | 'prev'>('next');
  const [isSpotlightPaused, setIsSpotlightPaused] = useState(false);
  const [isSpotlightHovered, setIsSpotlightHovered] = useState(false);

  // Category filter tab for the full product grid below the banner
  const [activeTab, setActiveTab] = useState<string>('all');

  const currentSlide = HERO_SLIDES[slideIdx];
  const activeSpotlightProduct = allProducts[productSlideIdx % allProducts.length];
  const spotlightDiscount =
    activeSpotlightProduct.mrp && activeSpotlightProduct.mrp > activeSpotlightProduct.price
      ? Math.round(
          ((activeSpotlightProduct.mrp - activeSpotlightProduct.price) /
            activeSpotlightProduct.mrp) *
            100,
        )
      : 0;

  // Auto-advance Hero Product Spotlight every 3.5 seconds across all products
  useEffect(() => {
    if (isSpotlightPaused || isSpotlightHovered || prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setProductSlideDir('next');
      setProductSlideIdx((prev) => (prev + 1) % allProducts.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [isSpotlightPaused, isSpotlightHovered, allProducts.length]);

  const displayedProducts =
    activeTab === 'all'
      ? allProducts
      : queryProducts({ category: activeTab, sort: 'featured' });

  const handleHeroProductNext = () => {
    setProductSlideDir('next');
    setProductSlideIdx((prev) => (prev + 1) % allProducts.length);
  };

  const handleHeroProductPrev = () => {
    setProductSlideDir('prev');
    setProductSlideIdx((prev) => (prev === 0 ? allProducts.length - 1 : prev - 1));
  };

  const handleAddSpotlightToCart = () => {
    addItem(activeSpotlightProduct, {
      variantLabel: activeSpotlightProduct.packSize,
      unitPrice: activeSpotlightProduct.price,
      quantity: 1,
    });
    showToast(
      `Added ${activeSpotlightProduct.name} (${activeSpotlightProduct.packSize}) to cart`,
      { actionLabel: 'View Cart', actionTo: '/cart' },
    );
  };

  return (
    <>
      <section className={styles.heroSection} aria-labelledby="hero-heading">
        <div className={styles.heroSlide}>
          <img
            key={currentSlide.id}
            src={currentSlide.image}
            alt={currentSlide.imageAlt}
            className={styles.heroBgImg}
            width={1376}
            height={768}
            loading="eager"
          />
          <div className={styles.heroOverlay} aria-hidden="true" />

          <div className={`container ${styles.heroContentWrap}`}>
            <div className={styles.heroGrid}>
              <div className={styles.heroContent}>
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

                <div className={styles.heroControls}>
                  <div className={styles.dots} role="group" aria-label="Hero slide selection">
                    {HERO_SLIDES.map((slide, idx) => (
                      <button
                        key={slide.id}
                        type="button"
                        className={`${styles.dotBtn} ${idx === slideIdx ? styles.dotActive : ''}`}
                        onClick={() => setSlideIdx(idx)}
                        aria-label={`Show slide ${idx + 1}: ${slide.headline}`}
                        aria-pressed={idx === slideIdx}
                      />
                    ))}
                  </div>

                  <div className={styles.arrows}>
                    <button
                      type="button"
                      className={styles.arrowBtn}
                      onClick={() =>
                        setSlideIdx((prev) => (prev === 0 ? HERO_SLIDES.length - 1 : prev - 1))
                      }
                      aria-label="Previous hero slide"
                    >
                      <ChevronLeft size={17} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={styles.arrowBtn}
                      onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
                      aria-label="Next hero slide"
                    >
                      <ChevronRight size={17} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Dynamic Sliding Product Spotlight across all products */}
              <div
                className={styles.heroSpotlightWrap}
                onMouseEnter={() => setIsSpotlightHovered(true)}
                onMouseLeave={() => setIsSpotlightHovered(false)}
                onFocus={() => setIsSpotlightHovered(true)}
                onBlur={() => setIsSpotlightHovered(false)}
                aria-label="Dynamic product showcase slider"
              >
                <div className={styles.spotlightShell}>
                  <div className={styles.spotlightTopBar}>
                    <span className={styles.spotlightLabel}>
                      <span className={styles.liveDot} aria-hidden="true" />
                      Featured Showcase
                    </span>

                    <div className={styles.spotlightControls}>
                      <span className={`${styles.spotlightCounter} tabular-nums`}>
                        {productSlideIdx + 1} / {allProducts.length}
                      </span>
                      <button
                        type="button"
                        className={styles.spotCtrlBtn}
                        onClick={handleHeroProductPrev}
                        aria-label="Previous featured product"
                      >
                        <ChevronLeft size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={styles.spotCtrlBtn}
                        onClick={() => setIsSpotlightPaused((prev) => !prev)}
                        aria-pressed={isSpotlightPaused}
                        aria-label={
                          isSpotlightPaused
                            ? 'Play product slide animation'
                            : 'Pause product slide animation'
                        }
                      >
                        {isSpotlightPaused ? (
                          <Play size={13} aria-hidden="true" />
                        ) : (
                          <Pause size={13} aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        className={styles.spotCtrlBtn}
                        onClick={handleHeroProductNext}
                        aria-label="Next featured product"
                      >
                        <ChevronRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className={styles.spotlightViewport}>
                    <div
                      key={activeSpotlightProduct.id}
                      className={
                        productSlideDir === 'next'
                          ? styles.spotlightCardNext
                          : styles.spotlightCardPrev
                      }
                    >
                      <Link
                        to={`/product/${activeSpotlightProduct.slug}`}
                        className={styles.spotlightMedia}
                        aria-label={`Explore ${activeSpotlightProduct.name}`}
                      >
                        <img
                          src={activeSpotlightProduct.image}
                          alt={`${activeSpotlightProduct.name} — ${activeSpotlightProduct.packSize}`}
                          className={styles.spotlightImg}
                          width={400}
                          height={300}
                        />
                        <div className={styles.spotlightBadges}>
                          <span className={styles.spotBadgeCategory}>
                            {activeSpotlightProduct.category}
                          </span>
                          {spotlightDiscount > 0 && (
                            <span className={styles.spotBadgeDiscount}>
                              {spotlightDiscount}% OFF
                            </span>
                          )}
                        </div>
                      </Link>

                      <div className={styles.spotlightBody}>
                        <Link
                          to={`/product/${activeSpotlightProduct.slug}`}
                          className={styles.spotlightTitle}
                        >
                          {activeSpotlightProduct.name}
                        </Link>
                        <p className={styles.spotlightDesc}>
                          {activeSpotlightProduct.description}
                        </p>

                        <div className={styles.spotlightPriceRow}>
                          <div>
                            <span className={`${styles.spotlightPrice} tabular-nums`}>
                              {formatINR(activeSpotlightProduct.price)}
                            </span>
                            {activeSpotlightProduct.mrp &&
                              activeSpotlightProduct.mrp > activeSpotlightProduct.price && (
                                <span className={`${styles.spotlightMrp} tabular-nums`}>
                                  {formatINR(activeSpotlightProduct.mrp)}
                                </span>
                              )}
                          </div>
                          <span className={styles.spotlightPack}>
                            {activeSpotlightProduct.packSize}
                          </span>
                        </div>

                        <div className={styles.spotlightActions}>
                          <Button size="sm" fullWidth onClick={handleAddSpotlightToCart}>
                            <ShoppingBag size={14} aria-hidden="true" />
                            Add to Cart
                          </Button>
                          <Button
                            to={`/product/${activeSpotlightProduct.slug}`}
                            variant="secondary"
                            size="sm"
                          >
                            View
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className={styles.progressTrack} aria-hidden="true">
                    <div
                      key={`${activeSpotlightProduct.id}-${isSpotlightPaused}`}
                      className={`${styles.progressBar} ${
                        isSpotlightPaused || isSpotlightHovered ? styles.progressPaused : ''
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="all-products-heading">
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
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
              {totalItems > 0 && (
                <Button to="/cart" size="sm">
                  <ShoppingBag size={15} aria-hidden="true" />
                  View Cart ({totalItems})
                </Button>
              )}
              <Button to="/shop" variant="secondary" size="sm">
                Advanced Filters &amp; Sort <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </div>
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

          <div className={styles.catalogLayout}>
            <div className={styles.homeProductsWrap}>
              <ProductGrid products={displayedProducts} />
            </div>

            <div className={styles.stickyCartCol}>
              <PageCartSection variant="sidebar" />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
