import { ArrowDown, ArrowRight, ChevronLeft, ChevronRight, Pause, Play, ShoppingBag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PageCartSection } from '../components/store/PageCartSection';
import { ProductGrid } from '../components/store/ProductGrid';
import { Button } from '../components/ui/Button';
import { SITE_CONFIG } from '../config/site';
import { useCart } from '../context/CartContext';
import { useCatalogue } from '../context/CatalogueContext';
import { usePageMeta } from '../hooks/usePageMeta';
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

  const { totalItems } = useCart();
  const { categories, products: allProducts, queryProducts } = useCatalogue();

  // Full-page hero slideshow state
  const [slideIdx, setSlideIdx] = useState(0);
  const [slideDir, setSlideDir] = useState<'next' | 'prev'>('next');
  const [isHeroPaused, setIsHeroPaused] = useState(false);
  const [isHeroHovered, setIsHeroHovered] = useState(false);

  // Category filter tab for the full product grid below the banner
  const [activeTab, setActiveTab] = useState<string>('all');

  const currentSlide = HERO_SLIDES[slideIdx];

  // Auto-advance full-page hero banner every 5 seconds
  useEffect(() => {
    if (isHeroPaused || isHeroHovered || prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setSlideDir('next');
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isHeroPaused, isHeroHovered]);

  const displayedProducts =
    activeTab === 'all'
      ? allProducts
      : queryProducts({ category: activeTab, sort: 'featured' });

  const handleHeroNext = () => {
    setSlideDir('next');
    setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const handleHeroPrev = () => {
    setSlideDir('prev');
    setSlideIdx((prev) => (prev === 0 ? HERO_SLIDES.length - 1 : prev - 1));
  };

  const handleDotSelect = (idx: number) => {
    setSlideDir(idx >= slideIdx ? 'next' : 'prev');
    setSlideIdx(idx);
  };

  return (
    <>
      <section
        className={styles.heroSection}
        aria-labelledby="hero-heading"
        onMouseEnter={() => setIsHeroHovered(true)}
        onMouseLeave={() => setIsHeroHovered(false)}
        onFocus={() => setIsHeroHovered(true)}
        onBlur={() => setIsHeroHovered(false)}
      >
        <div className={styles.heroSlide}>
          <img
            key={currentSlide.id}
            src={currentSlide.image}
            alt={currentSlide.imageAlt}
            className={`${styles.heroBgImg} ${
              slideDir === 'next' ? styles.heroBgSlideNext : styles.heroBgSlidePrev
            }`}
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
                  {String(slideIdx + 1).padStart(2, '0')} /{' '}
                  {String(HERO_SLIDES.length).padStart(2, '0')}
                </span>

                <div className={styles.dots} role="group" aria-label="Hero slide selection">
                  {HERO_SLIDES.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      className={`${styles.dotBtn} ${idx === slideIdx ? styles.dotActive : ''}`}
                      onClick={() => handleDotSelect(idx)}
                      aria-label={`Show slide ${idx + 1}: ${slide.headline}`}
                      aria-pressed={idx === slideIdx}
                    />
                  ))}
                </div>

                <div className={styles.arrows}>
                  <button
                    type="button"
                    className={styles.arrowBtn}
                    onClick={handleHeroPrev}
                    aria-label="Previous hero slide"
                  >
                    <ChevronLeft size={18} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.arrowBtn}
                    onClick={() => setIsHeroPaused((prev) => !prev)}
                    aria-pressed={isHeroPaused}
                    aria-label={isHeroPaused ? 'Play hero slideshow' : 'Pause hero slideshow'}
                  >
                    {isHeroPaused ? (
                      <Play size={15} aria-hidden="true" />
                    ) : (
                      <Pause size={15} aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    className={styles.arrowBtn}
                    onClick={handleHeroNext}
                    aria-label="Next hero slide"
                  >
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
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
              key={`${currentSlide.id}-${isHeroPaused}`}
              className={`${styles.heroProgressBar} ${
                isHeroPaused || isHeroHovered ? styles.progressPaused : ''
              }`}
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
