import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Package,
  Pause,
  Play,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CategoryCard } from '../components/store/CategoryCard';
import { ProductGrid } from '../components/store/ProductGrid';
import { Button } from '../components/ui/Button';
import { InlineMessage } from '../components/ui/InlineMessage';
import { SITE_CONFIG } from '../config/site';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import {
  BRAND_PILLARS,
  HOME_OFFERS,
  SAMPLE_TESTIMONIALS,
} from '../data/content';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  getAllCategories,
  getAllProducts,
  getBestSellers,
  getFeaturedProducts,
  queryProducts,
} from '../services/catalogueService';
import { formatINR } from '../utils/formatCurrency';
import { isValidEmail } from '../utils/validators';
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

const CARDS_PER_GRID_SLIDE = 4;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function HomePage() {
  usePageMeta({
    title: 'Indian Masalas, Spices & Pickles (Demo Storefront)',
    description:
      'Explore flavourful Indian masalas, spice powders, whole spices, and traditional pickles on our static demonstration storefront.',
  });

  const { addItem } = useCart();
  const { showToast } = useToast();

  const categories = getAllCategories();
  const allProducts = getAllProducts();
  const bestSellers = getBestSellers(8);
  const featuredPicks = getFeaturedProducts(8)
    .filter((item) => !bestSellers.some((best) => best.id === item.id))
    .slice(0, 4);

  // Hero background banner state
  const [slideIdx, setSlideIdx] = useState(0);

  // Dynamic Hero Product Spotlight Slider (cycles through all 26 products)
  const [productSlideIdx, setProductSlideIdx] = useState(0);
  const [productSlideDir, setProductSlideDir] = useState<'next' | 'prev'>('next');
  const [isSpotlightPaused, setIsSpotlightPaused] = useState(false);
  const [isSpotlightHovered, setIsSpotlightHovered] = useState(false);

  // Bestsellers / Quick-Shop Carousel Tabs
  const [activeTab, setActiveTab] = useState<string>('all-sliding');
  const [gridPageIdx, setGridPageIdx] = useState(0);
  const [gridSlideDir, setGridSlideDir] = useState<'next' | 'prev'>('next');
  const [isGridHovered, setIsGridHovered] = useState(false);
  const [isGridPaused, setIsGridPaused] = useState(false);

  // Newsletter state
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const [newsletterSubmitted, setNewsletterSubmitted] = useState(false);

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

  // Auto-advance Hero Product Spotlight every 3.5 seconds across all 26 products
  useEffect(() => {
    if (isSpotlightPaused || isSpotlightHovered || prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setProductSlideDir('next');
      setProductSlideIdx((prev) => (prev + 1) % allProducts.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [isSpotlightPaused, isSpotlightHovered, allProducts.length]);

  const tabProducts =
    activeTab === 'all-sliding'
      ? allProducts
      : activeTab === 'best-sellers'
        ? bestSellers
        : queryProducts({ category: activeTab, sort: 'featured' });

  const totalGridPages = Math.max(1, Math.ceil(tabProducts.length / CARDS_PER_GRID_SLIDE));
  const safeGridPage = gridPageIdx % totalGridPages;
  const visibleTabProducts = tabProducts.slice(
    safeGridPage * CARDS_PER_GRID_SLIDE,
    safeGridPage * CARDS_PER_GRID_SLIDE + CARDS_PER_GRID_SLIDE,
  );

  // Auto-slide product grid when viewing All 17 Products or multi-page category
  useEffect(() => {
    if (
      totalGridPages <= 1 ||
      isGridPaused ||
      isGridHovered ||
      prefersReducedMotion()
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setGridSlideDir('next');
      setGridPageIdx((prev) => (prev + 1) % totalGridPages);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [totalGridPages, isGridPaused, isGridHovered]);

  const handleTabChange = (nextTab: string) => {
    setActiveTab(nextTab);
    setGridPageIdx(0);
    setGridSlideDir('next');
  };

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

              {/* Dynamic Sliding Product Spotlight across all 26 products */}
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

      <div className={styles.uspStrip} role="region" aria-label="Storefront highlights">
        <div className={`container ${styles.uspGrid}`}>
          <div className={styles.uspItem}>
            <span className={styles.uspIcon} aria-hidden="true">
              <Sparkles size={20} />
            </span>
            <div>
              <p className={styles.uspTitle}>4 Kitchen Categories</p>
              <p className={styles.uspSub}>Powders, Masalas &amp; Podis, Batters &amp; Pickles</p>
            </div>
          </div>
          <div className={styles.uspItem}>
            <span className={styles.uspIcon} aria-hidden="true">
              <Package size={20} />
            </span>
            <div>
              <p className={styles.uspTitle}>Flexible Pack Sizes</p>
              <p className={styles.uspSub}>Select 100 g – 1 kg packs or sealed glass jars</p>
            </div>
          </div>
          <div className={styles.uspItem}>
            <span className={styles.uspIcon} aria-hidden="true">
              <CheckCircle2 size={20} />
            </span>
            <div>
              <p className={styles.uspTitle}>Ingredient Transparency</p>
              <p className={styles.uspSub}>Clear sample ingredient, allergen &amp; storage notes</p>
            </div>
          </div>
          <div className={styles.uspItem}>
            <span className={styles.uspIcon} aria-hidden="true">
              <ShieldCheck size={20} />
            </span>
            <div>
              <p className={styles.uspTitle}>Transparent Demo Checkout</p>
              <p className={styles.uspSub}>No real charges or payment data collected</p>
            </div>
          </div>
        </div>
      </div>

      <section className="section" aria-labelledby="categories-heading">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 id="categories-heading" className="section-title">
                Shop by Category
              </h2>
              <p className="section-subtitle">
                Explore authentic spice powders, traditional podis, fresh batters, pastes, and pickles.
              </p>
            </div>
            <Button to="/shop" variant="ghost">
              View All 17 Products <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>

          <div className="category-grid">
            {categories.map((category) => (
              <CategoryCard key={category.slug} category={category} />
            ))}
          </div>
        </div>
      </section>

      <section
        className="section"
        aria-labelledby="bestsellers-heading"
        onMouseEnter={() => setIsGridHovered(true)}
        onMouseLeave={() => setIsGridHovered(false)}
      >
        <div className="container">
          <div className="section-header">
            <div>
              <h2 id="bestsellers-heading" className="section-title">
                Explore All Products &amp; Bestsellers
              </h2>
              <p className="section-subtitle">
                Slide through all 17 products or filter by category and switch pack sizes directly on any card.
              </p>
            </div>
            <Button
              to={
                activeTab === 'all-sliding' || activeTab === 'best-sellers'
                  ? '/shop'
                  : `/category/${activeTab}`
              }
              variant="secondary"
              size="sm"
            >
              {activeTab === 'all-sliding' || activeTab === 'best-sellers'
                ? 'Browse Full Shop'
                : 'See All in Category'}
            </Button>
          </div>

          <div className={styles.tabsToolbar}>
            <div className={styles.tabsRow} role="tablist" aria-label="Quick category filter">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'all-sliding'}
                className={`${styles.tabBtn} ${activeTab === 'all-sliding' ? styles.tabActive : ''}`}
                onClick={() => handleTabChange('all-sliding')}
              >
                All 17 Products
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'best-sellers'}
                className={`${styles.tabBtn} ${activeTab === 'best-sellers' ? styles.tabActive : ''}`}
                onClick={() => handleTabChange('best-sellers')}
              >
                Best Sellers
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === cat.slug}
                  className={`${styles.tabBtn} ${activeTab === cat.slug ? styles.tabActive : ''}`}
                  onClick={() => handleTabChange(cat.slug)}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {totalGridPages > 1 && (
              <div className={styles.gridCarouselControls}>
                <span className={`${styles.gridPageIndicator} tabular-nums`}>
                  Slide {safeGridPage + 1} / {totalGridPages}
                </span>
                <button
                  type="button"
                  className={styles.gridSlideBtn}
                  onClick={() => {
                    setGridSlideDir('prev');
                    setGridPageIdx((prev) => (prev === 0 ? totalGridPages - 1 : prev - 1));
                  }}
                  aria-label="Previous product slide"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={styles.gridSlideBtn}
                  onClick={() => setIsGridPaused((prev) => !prev)}
                  aria-pressed={isGridPaused}
                  aria-label={isGridPaused ? 'Auto-slide products' : 'Pause product carousel'}
                >
                  {isGridPaused ? (
                    <Play size={14} aria-hidden="true" />
                  ) : (
                    <Pause size={14} aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  className={styles.gridSlideBtn}
                  onClick={() => {
                    setGridSlideDir('next');
                    setGridPageIdx((prev) => (prev + 1) % totalGridPages);
                  }}
                  aria-label="Next product slide"
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          <div
            key={`${activeTab}-${safeGridPage}`}
            className={
              gridSlideDir === 'next' ? styles.gridSlideWrapNext : styles.gridSlideWrapPrev
            }
          >
            <ProductGrid products={visibleTabProducts} />
          </div>
        </div>
      </section>

      <section className={`section ${styles.offersBand}`} aria-labelledby="offers-heading">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 id="offers-heading" className="section-title">
                Signature Podis, Masalas &amp; Pickles
              </h2>
              <p className="section-subtitle">
                Explore homestyle Telugu podis, everyday spice blends, and vegetarian &amp; chicken pickles.
              </p>
            </div>
            <Button to="/shop" variant="ghost">
              Shop Full Range <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>

          <div className={styles.promoGrid}>
            <article className={`${styles.promoCard} ${styles.promoDark}`}>
              <div className={styles.promoBody}>
                <span className={styles.promoBadge}>{HOME_OFFERS[0].badge}</span>
                <h3 className={styles.promoTitle}>{HOME_OFFERS[0].title}</h3>
                <p className={styles.promoDesc}>{HOME_OFFERS[0].description}</p>
                <Button to={HOME_OFFERS[0].ctaTo} size="sm">
                  {HOME_OFFERS[0].ctaLabel}
                </Button>
              </div>
              <div className={styles.promoMedia}>
                <img
                  src="/images/products/pappula-talimpu-powder.jpg"
                  alt="Pappula Talimpu Powder and roasted spice blends in terracotta bowl"
                  loading="lazy"
                  width={480}
                  height={360}
                />
              </div>
            </article>

            <article className={`${styles.promoCard} ${styles.promoCrimson}`}>
              <div className={styles.promoBody}>
                <span className={styles.promoBadge}>{HOME_OFFERS[1].badge}</span>
                <h3 className={styles.promoTitle}>{HOME_OFFERS[1].title}</h3>
                <p className={styles.promoDesc}>{HOME_OFFERS[1].description}</p>
                <Button to={HOME_OFFERS[1].ctaTo} variant="secondary" size="sm">
                  {HOME_OFFERS[1].ctaLabel}
                </Button>
              </div>
              <div className={styles.promoMedia}>
                <img
                  src="/images/products/mango-pickle.jpg"
                  alt="Traditional Mango Pickle in a glass jar with serving dish"
                  loading="lazy"
                  width={480}
                  height={360}
                />
              </div>
            </article>
          </div>
        </div>
      </section>

      {featuredPicks.length > 0 && (
        <section className="section" aria-labelledby="featured-heading">
          <div className="container">
            <div className="section-header">
              <div>
                <h2 id="featured-heading" className="section-title">
                  More Kitchen Essentials
                </h2>
                <p className="section-subtitle">
                  Explore Coriander Powder, Rasam Powder, Idli Batter, and Tomato Pickle.
                </p>
              </div>
              <Button to="/shop" variant="ghost">
                View All 17 Items <ArrowRight size={16} aria-hidden="true" />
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
                What Home Cooks Say (Sample Quotes)
              </h2>
              <p className="section-subtitle">
                Illustrative placeholder customer quotes demonstrating layout until verified reviews are collected.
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
              <h2 id="newsletter-heading" className={styles.newsletterTitle}>
                Get Seasonal Pickle &amp; Spice Updates
              </h2>
              <p className={styles.newsletterSub}>
                Preview our newsletter signup layout. No email address is saved or transmitted in this Version 1 demo.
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
                  <Button type="submit">Subscribe Preview</Button>
                  {newsletterError && (
                    <p className={styles.newsletterError} role="alert">
                      {newsletterError}
                    </p>
                  )}
                  <p className={styles.newsletterNote}>
                    Static demo UI only — email entries remain purely in your browser.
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
