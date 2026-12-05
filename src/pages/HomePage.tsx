import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Package,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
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
  queryProducts,
} from '../services/catalogueService';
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
    id: 'combos',
    eyebrow: 'Curated Kitchen Gift Boxes',
    headline: 'Everyday Pantry Sets & Pickle Trios',
    description:
      'Stock your spice rack with bundled everyday powders, regional blends, and tasting jars.',
    primaryLabel: 'Explore Combo Packs',
    primaryTo: '/category/combo-packs',
    secondaryLabel: 'Browse Masalas',
    secondaryTo: '/category/masalas',
    image: '/images/hero/combo-offers.jpg',
    imageAlt:
      'Curated kraft gift box with spice pouches, glass pickle jars, red chillies, and fresh curry leaves',
  },
  {
    id: 'craft',
    eyebrow: 'Whole Spices & Ground Blends',
    headline: 'Aromatic Whole Spices for Every Tadka',
    description:
      'From green cardamom pods and cinnamon quills to freshly ground turmeric and chilli.',
    primaryLabel: 'Shop Whole Spices',
    primaryTo: '/category/whole-spices',
    secondaryLabel: 'Shop Spice Powders',
    secondaryTo: '/category/spice-powders',
    image: '/images/hero/spice-craft.jpg',
    imageAlt:
      'Stone mortar and pestle surrounded by cinnamon, star anise, cloves, cardamom, and peppercorns',
  },
];

export function HomePage() {
  usePageMeta({
    title: 'Indian Masalas, Spices & Pickles (Demo Storefront)',
    description:
      'Explore flavourful Indian masalas, spice powders, whole spices, and traditional pickles on our static demonstration storefront.',
  });

  const categories = getAllCategories();
  const bestSellers = getBestSellers(8);
  const featuredPicks = getFeaturedProducts(8)
    .filter((item) => !bestSellers.some((best) => best.id === item.id))
    .slice(0, 4);

  const [slideIdx, setSlideIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<string>('best-sellers');

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const [newsletterSubmitted, setNewsletterSubmitted] = useState(false);

  const currentSlide = HERO_SLIDES[slideIdx];

  const displayedTabProducts =
    activeTab === 'best-sellers'
      ? bestSellers
      : queryProducts({ category: activeTab, sort: 'featured' }).slice(0, 4);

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
            src={currentSlide.image}
            alt={currentSlide.imageAlt}
            className={styles.heroBgImg}
            width={1376}
            height={768}
            loading="eager"
          />
          <div className={styles.heroOverlay} aria-hidden="true" />

          <div className={`container ${styles.heroContentWrap}`}>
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
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={styles.arrowBtn}
                  onClick={() =>
                    setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)
                  }
                  aria-label="Next hero slide"
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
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
              <p className={styles.uspTitle}>5 Indian Pantry Categories</p>
              <p className={styles.uspSub}>Masalas, powders, whole spices, pickles &amp; combos</p>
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
                Explore authentic blends, everyday powders, whole aromatics, and traditional pickles.
              </p>
            </div>
            <Button to="/shop" variant="ghost">
              View All 26 Products <ArrowRight size={16} aria-hidden="true" />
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
                Bestsellers &amp; Pantry Favourites
              </h2>
              <p className="section-subtitle">
                Switch pack sizes directly on any card or jump straight into a category below.
              </p>
            </div>
            <Button
              to={activeTab === 'best-sellers' ? '/shop' : `/category/${activeTab}`}
              variant="secondary"
              size="sm"
            >
              {activeTab === 'best-sellers' ? 'Browse Full Shop' : 'See All in Category'}
            </Button>
          </div>

          <div className={styles.tabsRow} role="tablist" aria-label="Quick category filter">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'best-sellers'}
              className={`${styles.tabBtn} ${activeTab === 'best-sellers' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('best-sellers')}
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
                onClick={() => setActiveTab(cat.slug)}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <ProductGrid products={displayedTabProducts} />
        </div>
      </section>

      <section className={`section ${styles.offersBand}`} aria-labelledby="offers-heading">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 id="offers-heading" className="section-title">
                Curated Pantry Combos &amp; Offers
              </h2>
              <p className="section-subtitle">
                Save on bundled kitchen essentials and gift-ready glass jar pickle trios.
              </p>
            </div>
            <Button to="/category/combo-packs" variant="ghost">
              Shop Combo Packs <ArrowRight size={16} aria-hidden="true" />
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
                  src="/images/products/everyday-kitchen-masala-set.jpg"
                  alt="Four kraft pouches and four glass jars in an Everyday Kitchen Masala Set tray"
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
                  alt="Traditional Avakaya Mango Pickle in a glass jar with serving dish"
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
                  More Chef &amp; Regional Picks
                </h2>
                <p className="section-subtitle">
                  Explore sambar powder, green cardamom pods, and multi-jar regional boxes.
                </p>
              </div>
              <Button to="/shop" variant="ghost">
                View All 26 Items <ArrowRight size={16} aria-hidden="true" />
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
