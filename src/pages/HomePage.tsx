import { ArrowDown, ArrowRight, Award, Leaf, ShieldCheck, Star, Utensils } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductGrid } from '../components/store/ProductGrid';
import { Button } from '../components/ui/Button';
import { useCatalogue } from '../context/CatalogueContext';
import { DEFAULT_STORE_SETTINGS, useSiteSettings } from '../context/SiteSettingsContext';
import { usePageMeta } from '../hooks/usePageMeta';
import styles from './HomePage.module.css';

const HERO_SLIDE_INTERVAL_MS = 2800;

interface HeroPackPalette {
  primaryText: string;
  silkLight: string;
  silkMid: string;
  silkDeep: string;
}

const CRIMSON_PACK: HeroPackPalette = {
  primaryText: '#a31718',
  silkLight: '#d91f22',
  silkMid: '#b51416',
  silkDeep: '#760708',
};

const HERO_PACK_THEMES: Record<string, HeroPackPalette> = {
  'coriander-powder': {
    primaryText: '#0f4722',
    silkLight: '#178c39',
    silkMid: '#0c6829',
    silkDeep: '#044118',
  },
  'turmeric-powder': {
    primaryText: '#b97704',
    silkLight: '#f3b724',
    silkMid: '#d49514',
    silkDeep: '#8e5b06',
  },
  'sambar-powder': {
    primaryText: '#c74a15',
    silkLight: '#f59826',
    silkMid: '#e67814',
    silkDeep: '#b34608',
  },
  'rasam-powder': {
    primaryText: '#5c2c16',
    silkLight: '#8c4e2a',
    silkMid: '#6e3a1e',
    silkDeep: '#45200c',
  },
};

const BOWL_IMAGE_SLUGS = new Set([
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

function getHeroPackPalette(slug?: string): HeroPackPalette {
  if (!slug) return CRIMSON_PACK;
  return HERO_PACK_THEMES[slug] ?? CRIMSON_PACK;
}

function splitHeroTitle(name: string): { primary: string; secondary: string } {
  const words = name.trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (words.length <= 1) {
    return { primary: words[0] ?? 'SSS MASALA', secondary: '' };
  }
  const trailing = words[words.length - 1];
  const leading = words.slice(0, -1).join(' ');
  return { primary: leading, secondary: trailing };
}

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
  const packPalette = getHeroPackPalette(currentProduct?.slug);
  const titleParts = splitHeroTitle(currentProduct?.name ?? 'Sambar Powder');
  const bowlImageSrc = currentProduct
    ? BOWL_IMAGE_SLUGS.has(currentProduct.slug)
      ? `/images/hero/bowls/${currentProduct.slug}.jpg`
      : currentProduct.image
    : '';
  const waveId = currentProduct ? currentProduct.slug.replace(/[^a-z0-9]/gi, '') : 'default';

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
        <h1 id="hero-heading" className="sr-only">
          {currentSlide.headline}
        </h1>

        <div className={styles.heroBannerStage}>
          <div className={styles.heroSunburst} aria-hidden="true" />

          {/* Desktop / Tablet Golden S-Wave & Layered Satin Silk Backdrop */}
          <svg
            className={`${styles.heroWaveDesktop} ${styles.heroWaveSvg}`}
            viewBox="0 0 1440 520"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`goldRibbon-${waveId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fff0b3" />
                <stop offset="30%" stopColor="#e8b030" />
                <stop offset="65%" stopColor="#fce085" />
                <stop offset="100%" stopColor="#9e6606" />
              </linearGradient>
              <linearGradient id={`silkWave-${waveId}`} x1="12%" y1="0%" x2="96%" y2="100%">
                <stop offset="0%" stopColor={packPalette.silkLight} />
                <stop offset="48%" stopColor={packPalette.silkMid} />
                <stop offset="100%" stopColor={packPalette.silkDeep} />
              </linearGradient>
              <radialGradient id={`silkGlow-${waveId}`} cx="68%" cy="44%" r="42%">
                <stop offset="0%" stopColor="rgba(255, 240, 195, 0.34)" />
                <stop offset="55%" stopColor="rgba(255, 215, 130, 0.1)" />
                <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
              </radialGradient>
              <linearGradient id={`silkFold-${waveId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="rgba(255, 255, 255, 0.18)" />
                <stop offset="50%" stopColor="rgba(255, 255, 255, 0.02)" />
                <stop offset="100%" stopColor="rgba(0, 0, 0, 0.22)" />
              </linearGradient>
              <clipPath id={`silkClip-${waveId}`}>
                <path d="M 558 0 C 702 88, 766 312, 992 404 C 1158 470, 1312 440, 1440 410 L 1440 0 Z" />
              </clipPath>
            </defs>
            {/* Outer Gold Foil S-Wave */}
            <path
              d="M 520 0 C 675 95, 742 335, 978 432 C 1152 504, 1308 474, 1440 442 L 1440 0 Z"
              fill={`url(#goldRibbon-${waveId})`}
            />
            {/* Crisp Bright Foil Edge Highlight */}
            <path
              d="M 524 0 C 679 94, 746 332, 980 428 C 1153 500, 1309 470, 1440 438"
              fill="none"
              stroke="rgba(255, 250, 224, 0.55)"
              strokeWidth="2.5"
            />
            {/* Colored Satin Silk Wave */}
            <path
              d="M 558 0 C 702 88, 766 312, 992 404 C 1158 470, 1312 440, 1440 410 L 1440 0 Z"
              fill={`url(#silkWave-${waveId})`}
            />
            {/* Layered Satin Drapery Folds & Halo Inside Silk Wave */}
            <g clipPath={`url(#silkClip-${waveId})`}>
              <rect x="520" y="0" width="920" height="520" fill={`url(#silkGlow-${waveId})`} />
              <path
                d="M 610 -30 C 820 120, 1080 140, 1480 40 L 1480 260 C 1100 320, 820 260, 560 90 Z"
                fill={`url(#silkFold-${waveId})`}
              />
              <path
                d="M 720 180 C 960 290, 1210 270, 1480 190 L 1480 480 L 920 480 Z"
                fill="rgba(0, 0, 0, 0.14)"
              />
            </g>
          </svg>

          {/* Mobile Vertical Crown Ribbon Wave (self-contained defs so display:none desktop SVG never hides gradients) */}
          <svg
            className={`${styles.heroWaveMobile} ${styles.heroWaveSvg}`}
            viewBox="0 0 600 260"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`goldRibbonMob-${waveId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fff0b3" />
                <stop offset="45%" stopColor="#e8b030" />
                <stop offset="100%" stopColor="#9e6606" />
              </linearGradient>
              <linearGradient id={`silkWaveMob-${waveId}`} x1="15%" y1="0%" x2="90%" y2="100%">
                <stop offset="0%" stopColor={packPalette.silkLight} />
                <stop offset="52%" stopColor={packPalette.silkMid} />
                <stop offset="100%" stopColor={packPalette.silkDeep} />
              </linearGradient>
            </defs>
            <path
              d="M 0 0 L 600 0 L 600 218 C 430 262, 175 196, 0 242 Z"
              fill={`url(#goldRibbonMob-${waveId})`}
            />
            <path
              d="M 0 0 L 600 0 L 600 202 C 430 246, 175 180, 0 226 Z"
              fill={`url(#silkWaveMob-${waveId})`}
            />
          </svg>

          {currentProduct && (
            <Link
              key={currentProduct.id}
              to={`/product/${currentProduct.slug}`}
              aria-label={`View ${currentProduct.name}`}
              className={`${styles.heroPackSlide} ${styles.heroSlideEnter}`}
            >
              {/* Left Packaging Typography & Quality Seals */}
              <div className={styles.heroLeftCol}>
                <img
                  src="/images/sss-brand-logo.jpg"
                  alt=""
                  className={styles.heroCrestLogo}
                  width={120}
                  height={120}
                  aria-hidden="true"
                />

                <div className={styles.heroTitleBlock}>
                  <span
                    className={styles.heroPrimaryTitle}
                    style={{ color: packPalette.primaryText }}
                  >
                    {titleParts.primary}
                  </span>
                  {titleParts.secondary && (
                    <span className={styles.heroSecondaryTitle}>{titleParts.secondary}</span>
                  )}
                </div>

                <div className={styles.heroTaglineRow} aria-hidden="true">
                  <span className={styles.heroFlourish} />
                  <span className={styles.heroTaglineText}>
                    Pure &bull; Natural &bull; Hygienic
                  </span>
                  <span className={styles.heroFlourish} />
                </div>

                <div className={styles.heroSealsRow} aria-hidden="true">
                  <div className={styles.heroSealItem}>
                    <span className={styles.heroSealCircle}>
                      <Leaf size={18} strokeWidth={2.2} />
                    </span>
                    <span className={styles.heroSealLabel}>100% NATURAL</span>
                  </div>
                  <div className={styles.heroSealItem}>
                    <span className={styles.heroSealCircle}>
                      <Utensils size={18} strokeWidth={2.2} />
                    </span>
                    <span className={styles.heroSealLabel}>FRESHLY GROUND</span>
                  </div>
                  <div className={styles.heroSealItem}>
                    <span className={styles.heroSealCircle}>
                      <Award size={18} strokeWidth={2.2} />
                    </span>
                    <span className={styles.heroSealLabel}>PREMIUM QUALITY</span>
                  </div>
                  <div className={styles.heroSealItem}>
                    <span className={styles.heroSealCircle}>
                      <ShieldCheck size={18} strokeWidth={2.2} />
                    </span>
                    <span className={styles.heroSealLabel}>HYGIENIC &amp; SAFE</span>
                  </div>
                </div>
              </div>

              {/* Right Silk Food Showcase Stage & Crisp Quality Badges */}
              <div className={styles.heroRightCol}>
                <div className={styles.heroDishWrap}>
                  <div className={styles.heroDishRing}>
                    <img
                      src={bowlImageSrc}
                      alt={currentProduct.name}
                      className={styles.heroDishImg}
                      width={512}
                      height={512}
                      loading="eager"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (target.dataset.fallbackApplied) return;
                        target.dataset.fallbackApplied = 'true';
                        target.src = currentProduct.image;
                      }}
                    />
                  </div>
                </div>

                <div className={styles.heroBadgeTop} aria-hidden="true">
                  <span className={styles.heroBadgeTopTitle}>100%</span>
                  <span className={styles.heroBadgeTopSub}>NATURAL</span>
                  <Leaf size={12} className={styles.heroBadgeTopLeaf} />
                </div>

                <div
                  className={styles.heroBadgeQuality}
                  style={{ background: packPalette.silkDeep }}
                  aria-hidden="true"
                >
                  <div className={styles.heroBadgeStars}>
                    <Star size={8} fill="#fde08d" stroke="none" />
                    <Star size={10} fill="#fde08d" stroke="none" />
                    <Star size={8} fill="#fde08d" stroke="none" />
                  </div>
                  <span className={styles.heroBadgeQualityText}>PREMIUM QUALITY</span>
                  <div className={styles.heroBadgeStars}>
                    <Star size={8} fill="#fde08d" stroke="none" />
                    <Star size={10} fill="#fde08d" stroke="none" />
                    <Star size={8} fill="#fde08d" stroke="none" />
                  </div>
                </div>

                <div className={styles.heroLeafRibbon} aria-hidden="true">
                  <div className={styles.heroLeafCluster}>
                    <Leaf size={24} fill="#2bb648" stroke="#e9faed" strokeWidth={1.35} />
                    <Leaf size={30} fill="#36cc54" stroke="#e9faed" strokeWidth={1.35} />
                    <Leaf size={24} fill="#2bb648" stroke="#e9faed" strokeWidth={1.35} />
                  </div>
                  <span className={styles.heroLeafPill}>100% Natural</span>
                </div>
              </div>
            </Link>
          )}

          {/* Bottom-Center Progress Dots & Browse CTA (independent of product Link) */}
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
