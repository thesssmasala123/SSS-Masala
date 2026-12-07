import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Leaf,
  PackageCheck,
  Quote,
  ShieldCheck,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { CategoryCard } from '../components/store/CategoryCard';
import { PageCartSection } from '../components/store/PageCartSection';
import { ProductGrid } from '../components/store/ProductGrid';
import { Button } from '../components/ui/Button';
import { SITE_CONFIG } from '../config/site';
import { useCatalogue } from '../context/CatalogueContext';
import { BRAND_PILLARS, HOME_OFFERS, SAMPLE_TESTIMONIALS } from '../data/content';
import { usePageMeta } from '../hooks/usePageMeta';
import { isValidEmail } from '../utils/validators';
import styles from './HomePage.module.css';

const PILLAR_ICONS = [ShieldCheck, Leaf, BookOpen, PackageCheck] as const;

const COLLECTION_IMAGES: Record<string, string> = {
  'offer-podis': '/images/categories/masalas.jpg',
  'offer-pickles': '/images/categories/pickles.jpg',
};

export function HomePage() {
  usePageMeta({
    title: 'Authentic Indian Masalas, Spice Powders & Pickles',
    description:
      'Explore SSS Masala & Pickles — pure spice powders, roasted South Indian podis, stone-ground batters, and traditional pickles crafted for Indian home kitchens.',
  });

  const { categories, products: allProducts, getBestSellers, queryProducts } = useCatalogue();
  const [activeTab, setActiveTab] = useState<string>('all');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const [newsletterSuccess, setNewsletterSuccess] = useState('');

  const bestsellers = getBestSellers(8);
  const displayedProducts =
    activeTab === 'all'
      ? allProducts
      : queryProducts({ category: activeTab, sort: 'featured' });

  const handleNewsletterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = newsletterEmail.trim();
    if (!isValidEmail(email)) {
      setNewsletterError('Please enter a valid email address.');
      setNewsletterSuccess('');
      return;
    }
    setNewsletterError('');
    setNewsletterSuccess(
      `Thank you — ${email} has been noted for seasonal kitchen notes and fresh batch updates.`,
    );
    setNewsletterEmail('');
  };

  return (
    <>
      {/* 3. Artisanal Editorial Hero Section */}
      <section className={styles.heroSection} aria-labelledby="hero-heading">
        <div className="container">
          <div className={styles.heroGrid}>
            <div className={styles.heroTextCol}>
              <span className={styles.heroLabel}>
                <span className={styles.heroLabelDot} aria-hidden="true" />
                {SITE_CONFIG.brandName} • Indian Pantry Craft
              </span>

              <h1 id="hero-heading" className={styles.heroTitle}>
                Bring Home the Taste of Tradition
              </h1>

              <p className={styles.heroDesc}>
                Pure single-origin spice powders, slow-roasted South Indian podis, freshly ground
                batters and pastes, and oil-cured homestyle pickles made for everyday meals.
              </p>

              <div className={styles.heroActions}>
                <Button to="/shop" size="lg">
                  Explore Our Products
                  <ArrowRight size={17} aria-hidden="true" />
                </Button>
                <Button to="/about" variant="secondary" size="lg">
                  Discover Our Story
                </Button>
              </div>

              <div className={styles.heroMetaStrip}>
                <span className={styles.heroMetaItem}>
                  <CheckCircle2 size={14} className={styles.heroMetaAccent} aria-hidden="true" />
                  Transparent Ingredient Lists
                </span>
                <span className={styles.heroMetaItem}>
                  <CheckCircle2 size={14} className={styles.heroMetaAccent} aria-hidden="true" />
                  Flexible Pack &amp; Jar Sizes
                </span>
                <span className={styles.heroMetaItem}>
                  <CheckCircle2 size={14} className={styles.heroMetaAccent} aria-hidden="true" />
                  Cash on Delivery &amp; Enquiry
                </span>
              </div>
            </div>

            <div className={styles.heroMediaCol}>
              <div className={styles.heroMainPhoto}>
                <img
                  src="/images/hero/pantry-hero.jpg"
                  alt="Assorted Indian masalas, spice bowls, and traditional glass pickle jars arranged on cream linen"
                  width={1376}
                  height={768}
                  loading="eager"
                />
              </div>

              <div className={styles.heroSubPhotos}>
                <div className={styles.heroSubFrame}>
                  <img
                    src="/images/hero/spice-craft.jpg"
                    alt="Stone mortar and pestle surrounded by cinnamon, cloves, green cardamom, and curry leaves"
                    width={1376}
                    height={768}
                    loading="eager"
                  />
                </div>
                <div className={styles.heroSubFrame}>
                  <img
                    src="/images/products/mango-pickle.jpg"
                    alt="Traditional spiced Indian mango pickle prepared with aromatic tempering oils"
                    width={800}
                    height={600}
                    loading="eager"
                  />
                </div>
              </div>

              <p className={styles.heroCaption}>
                Brass-bowl powders, stone-ground blends, and sunlit glass pickle jars.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Shop by Category */}
      <section className="section" aria-labelledby="categories-heading">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="section-eyebrow">Curated Pantry Aisles</span>
              <h2 id="categories-heading" className="section-title">
                Shop by Category
              </h2>
              <p className="section-subtitle">
                Explore authentic kitchen essentials across spice powders, traditional masalas and
                podis, fresh pastes and batters, and homemade pickles.
              </p>
            </div>

            <Button to="/shop" variant="secondary" size="sm">
              Shop All Products
              <ArrowRight size={15} aria-hidden="true" />
            </Button>
          </div>

          <div className="category-grid">
            {categories.map((category) => (
              <CategoryCard key={category.slug} category={category} />
            ))}
          </div>
        </div>
      </section>

      {/* 5. Bestselling Products */}
      <section
        className="section"
        style={{ paddingTop: 0 }}
        aria-labelledby="bestsellers-heading"
      >
        <div className="container">
          <div className="section-header">
            <div>
              <span className="section-eyebrow">Kitchen Favourites</span>
              <h2 id="bestsellers-heading" className="section-title">
                Bestselling Products
              </h2>
              <p className="section-subtitle">
                Daily Indian pantry staples loved across home kitchens, with flexible pack weights
                you can switch directly on each card.
              </p>
            </div>

            <Button to="/shop?sort=featured" variant="ghost" size="sm">
              View Complete Store ({allProducts.length})
              <ArrowRight size={15} aria-hidden="true" />
            </Button>
          </div>

          <ProductGrid products={bestsellers} />
        </div>
      </section>

      {/* 6. Brand Story Section */}
      <section className={`section ${styles.storyBand}`} aria-labelledby="story-heading">
        <div className="container">
          <div className={styles.storyGrid}>
            <div className={styles.storyPhotoWrap}>
              <img
                src="/images/hero/spice-craft.jpg"
                alt="Traditional stone mortar and pestle surrounded by whole Indian spices and fresh curry leaves"
                width={1376}
                height={768}
                loading="lazy"
              />
            </div>

            <div className={styles.storyCopy}>
              <div>
                <span className="section-eyebrow">Our Story</span>
                <h2 id="story-heading" className="section-title">
                  Honest Ingredients, Familiar Home Flavours
                </h2>
              </div>

              <p className={styles.storyParagraph}>{SITE_CONFIG.brandPromise}</p>

              <p className={styles.storyParagraph}>
                Every product in our collection—from bright Mirchi and Turmeric powders to Chintachiguru
                Podi, fresh fermented batters, and aromatic Chicken and Mango pickles—clearly shares
                recipe ingredients, allergen guidance, and proper home storage care before you add
                it to your basket.
              </p>

              <div className={styles.storyActions}>
                <Button to="/about" variant="secondary">
                  Read Our Story
                  <ArrowRight size={16} aria-hidden="true" />
                </Button>
                <Button to="/faq" variant="ghost">
                  Storage &amp; Kitchen FAQ
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Featured Collections & Filterable Complete Catalogue */}
      <section
        id="all-products-section"
        className="section"
        aria-labelledby="collections-heading"
      >
        <div className="container">
          <div className="section-header">
            <div>
              <span className="section-eyebrow">Regional Spotlights</span>
              <h2 id="collections-heading" className="section-title">
                Featured Collections
              </h2>
              <p className="section-subtitle">
                Discover traditional South Indian podis paired alongside classic glass-jar pickles.
              </p>
            </div>
          </div>

          <div className={styles.collectionsPair}>
            {HOME_OFFERS.map((offer) => (
              <article key={offer.id} className={styles.collectionCard}>
                <div className={styles.collectionMedia}>
                  <img
                    src={COLLECTION_IMAGES[offer.id] ?? '/images/categories/masalas.jpg'}
                    alt={offer.title}
                    width={800}
                    height={600}
                    loading="lazy"
                  />
                </div>
                <div className={styles.collectionBody}>
                  <span className={styles.collectionBadge}>{offer.badge}</span>
                  <h3 className={styles.collectionTitle}>{offer.title}</h3>
                  <p className={styles.collectionDesc}>{offer.description}</p>
                  <Button to={offer.ctaTo} variant="secondary" size="sm">
                    {offer.ctaLabel}
                    <ArrowRight size={14} aria-hidden="true" />
                  </Button>
                </div>
              </article>
            ))}
          </div>

          <div className={styles.tabsHeaderBlock}>
            <div>
              <span className="section-eyebrow">Complete Pantry Shelf</span>
              <h2 id="all-products-heading" className="section-title">
                All Products ({displayedProducts.length})
              </h2>
            </div>

            <Button to="/shop" variant="secondary" size="sm">
              Advanced Filters &amp; Sort
              <ArrowRight size={15} aria-hidden="true" />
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

      {/* 8. Why Choose Our Products */}
      <section className={`section ${styles.pillarsBand}`} aria-labelledby="pillars-heading">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="section-eyebrow">Craft &amp; Transparency</span>
              <h2 id="pillars-heading" className="section-title">
                Why Choose Our Products
              </h2>
            </div>
          </div>

          <div className={styles.pillarsGrid}>
            {BRAND_PILLARS.map((pillar, index) => {
              const Icon = PILLAR_ICONS[index] ?? ShieldCheck;
              return (
                <article key={pillar.title} className={styles.pillarCard}>
                  <span className={styles.pillarIcon} aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <h3 className={styles.pillarTitle}>{pillar.title}</h3>
                  <p className={styles.pillarDesc}>{pillar.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. Customer Reviews */}
      <section className="section" aria-labelledby="reviews-heading">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="section-eyebrow">Home Kitchen Notes</span>
              <h2 id="reviews-heading" className="section-title">
                Customer Reviews
              </h2>
              <p className="section-subtitle">
                Sample reader perspectives illustrating how cooks pair our podis, batters, and
                pickles every week.
              </p>
            </div>
          </div>

          <div className={styles.reviewsGrid}>
            {SAMPLE_TESTIMONIALS.map((review) => (
              <figure key={review.id} className={styles.reviewCard} style={{ margin: 0 }}>
                <blockquote style={{ margin: 0 }}>
                  <Quote size={20} className={styles.reviewQuoteIcon} aria-hidden="true" />
                  <p className={styles.reviewQuote}>&ldquo;{review.quote}&rdquo;</p>
                </blockquote>
                <figcaption className={styles.reviewMeta}>
                  <span className={styles.reviewAuthor}>{review.author}</span>
                  <span className={styles.reviewLocation}>
                    {review.location} • {review.sampleLabel}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 10. Newsletter Subscription */}
      <section
        className="section"
        style={{ paddingTop: 0 }}
        aria-labelledby="newsletter-heading"
      >
        <div className="container">
          <div className={styles.newsletterCard}>
            <div>
              <span className={styles.newsletterEyebrow}>Kitchen Dispatch</span>
              <h2 id="newsletter-heading" className={styles.newsletterTitle}>
                Receive Fresh Spice &amp; Pickle Notes
              </h2>
              <p className={styles.newsletterDesc}>
                Stay informed about new podi additions, seasonal pickle jars, and traditional recipe
                pairings from SSS Masala &amp; Pickles.
              </p>
            </div>

            <form className={styles.newsletterForm} onSubmit={handleNewsletterSubmit} noValidate>
              <div className={styles.newsletterInputRow}>
                <input
                  type="email"
                  className={styles.newsletterInput}
                  placeholder="Enter your email address"
                  aria-label="Email address for newsletter"
                  value={newsletterEmail}
                  onChange={(e) => {
                    setNewsletterEmail(e.target.value);
                    if (newsletterError) setNewsletterError('');
                  }}
                />
                <button type="submit" className={styles.newsletterBtn}>
                  Subscribe
                </button>
              </div>

              {newsletterError && (
                <p role="alert" className={styles.newsletterError}>
                  {newsletterError}
                </p>
              )}
              {newsletterSuccess && (
                <p role="status" className={styles.newsletterStatus}>
                  {newsletterSuccess}
                </p>
              )}
            </form>
          </div>
        </div>
      </section>

      <PageCartSection variant="bar" />
    </>
  );
}
