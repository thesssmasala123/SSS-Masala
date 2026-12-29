import { ChevronLeft, ChevronRight, Heart, PackageX, ShoppingBag } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { ProductGrid } from '../components/store/ProductGrid';
import { ProductRating } from '../components/store/ProductRating';
import { RecentlyViewedSection } from '../components/store/RecentlyViewedSection';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { QuantityStepper } from '../components/ui/QuantityStepper';
import { WhatsAppIcon } from '../components/ui/WhatsAppIcon';
import { useCart } from '../context/CartContext';
import { useCatalogue } from '../context/CatalogueContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { useWishlist } from '../context/WishlistContext';
import { SITE_CONFIG } from '../config/site';
import { usePageMeta } from '../hooks/usePageMeta';
import { trackEvent } from '../services/analyticsService';
import {
  loadRecentlyViewedIds,
  recordRecentlyViewed,
} from '../services/recentlyViewedStorage';
import { formatINR } from '../utils/formatCurrency';
import { getProductUsageGuide } from '../utils/productUsageGuide';
import { buildProductOrderMessage, buildWhatsAppUrl } from '../utils/whatsapp';
import styles from './ProductDetailPage.module.css';

const PRODUCT_GALLERY_INTERVAL_MS = 3800;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function ProductDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { getProductBySlug, getRelatedProducts } = useCatalogue();
  const { settings } = useSiteSettings();
  const product = getProductBySlug(slug);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isGalleryHovered, setIsGalleryHovered] = useState(false);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    loadRecentlyViewedIds(),
  );

  const dragStartXRef = useRef<number | null>(null);
  const wheelLockUntilRef = useRef<number>(0);

  const galleryCount = product ? Math.max(1, product.gallery.length) : 1;

  useEffect(() => {
    setSelectedImageIdx(0);
    setSelectedVariantIdx(0);
    setQuantity(1);
    setDragOffsetPx(0);
    if (product) {
      trackEvent('product_view', { productId: product.id, slug: product.slug });
      setRecentlyViewedIds(recordRecentlyViewed(product.id));
    }
  }, [slug, product]);

  useEffect(() => {
    if (galleryCount <= 1 || isGalleryHovered || dragOffsetPx !== 0 || prefersReducedMotion()) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setSelectedImageIdx((prev) => (prev + 1) % galleryCount);
    }, PRODUCT_GALLERY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [galleryCount, isGalleryHovered, dragOffsetPx]);

  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const productMetaImage = product?.image && !product.image.startsWith('data:')
    ? `${SITE_CONFIG.siteUrl}${product.image.startsWith('/') ? product.image : `/${product.image}`}`
    : `${SITE_CONFIG.siteUrl}/images/sss-brand-logo.jpg`;

  const productJsonLd = product
    ? [
        {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: product.description,
          sku: product.id,
          category: product.category,
          image: productMetaImage,
          brand: {
            '@type': 'Brand',
            name: SITE_CONFIG.brandName,
          },
          offers: {
            '@type': 'Offer',
            url: `${SITE_CONFIG.siteUrl}/product/${product.slug}`,
            priceCurrency: 'INR',
            price: product.variants?.[0]?.price ?? product.price,
            availability:
              product.stockStatus === 'out_of_stock'
                ? 'https://schema.org/OutOfStock'
                : 'https://schema.org/InStock',
            seller: {
              '@type': 'Organization',
              name: SITE_CONFIG.brandName,
            },
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_CONFIG.siteUrl}/` },
            {
              '@type': 'ListItem',
              position: 2,
              name: product.category,
              item: `${SITE_CONFIG.siteUrl}/category/${product.categorySlug}`,
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: product.name,
              item: `${SITE_CONFIG.siteUrl}/product/${product.slug}`,
            },
          ],
        },
      ]
    : undefined;

  usePageMeta({
    title: product ? `${product.name} (${product.packSize})` : 'Product Not Found',
    description:
      product?.description ??
      'The requested spice, masala, batter, or pickle product could not be found in our store.',
    canonicalPath: product ? `/product/${product.slug}` : undefined,
    image: product?.image,
    ogType: product ? 'product' : 'website',
    noIndex: !product,
    jsonLd: productJsonLd,
  });

  if (!product) {
    return (
      <div className="container section">
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'Shop', to: '/shop' },
            { label: 'Unavailable Product' },
          ]}
        />
        <EmptyState
          icon={<PackageX size={28} />}
          title="Sample product not available"
          description="We could not find that product in the sample catalogue. It may have moved or been renamed."
          actions={
            <>
              <Button to="/shop">Browse All Products</Button>
              <Button to="/" variant="secondary">
                Return Home
              </Button>
            </>
          }
        />
      </div>
    );
  }

  const galleryImages = product.gallery.length > 0 ? product.gallery : [product.image];
  const safeImageIdx = Math.min(selectedImageIdx, galleryImages.length - 1);
  const activeVariant = product.variants?.[selectedVariantIdx];

  const showPrevImage = () => {
    setSelectedImageIdx((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
  };

  const showNextImage = () => {
    setSelectedImageIdx((prev) => (prev + 1) % galleryImages.length);
  };

  const handleGalleryWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (galleryImages.length <= 1) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 16) return;
    e.preventDefault();
    const now = Date.now();
    if (now < wheelLockUntilRef.current) return;
    wheelLockUntilRef.current = now + 380;
    if (e.deltaX > 0) showNextImage();
    else showPrevImage();
  };

  const startDrag = (clientX: number, target: EventTarget | null) => {
    if (galleryImages.length <= 1) return;
    if ((target as HTMLElement | null)?.closest('button')) return;
    dragStartXRef.current = clientX;
  };

  const moveDrag = (clientX: number) => {
    if (dragStartXRef.current === null) return;
    setDragOffsetPx(clientX - dragStartXRef.current);
  };

  const finishDrag = (clientX: number) => {
    if (dragStartXRef.current === null) return;
    const delta = clientX - dragStartXRef.current;
    dragStartXRef.current = null;
    setDragOffsetPx(0);
    if (delta > 40) showPrevImage();
    else if (delta < -40) showNextImage();
  };

  const handleMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    startDrag(e.clientX, e.target);
  };

  const handleMouseMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    moveDrag(e.clientX);
  };

  const handleMouseUp = (e: ReactMouseEvent<HTMLDivElement>) => {
    finishDrag(e.clientX);
  };

  const handleTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    const x = e.touches[0]?.clientX;
    if (x != null) startDrag(x, e.target);
  };

  const handleTouchMove = (e: ReactTouchEvent<HTMLDivElement>) => {
    const x = e.touches[0]?.clientX;
    if (x != null) moveDrag(x);
  };

  const handleTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    const x = e.changedTouches[0]?.clientX;
    if (x != null) finishDrag(x);
    else {
      dragStartXRef.current = null;
      setDragOffsetPx(0);
    }
  };
  const currentPrice = activeVariant?.price ?? product.price;
  const currentMrp = activeVariant?.mrp ?? product.mrp;
  const currentPack = activeVariant?.label ?? product.packSize;
  const totalPrice = currentPrice * quantity;
  const totalMrp = currentMrp ? currentMrp * quantity : undefined;
  const saved = isWishlisted(product.id);
  const isOutOfStock = product.stockStatus === 'out_of_stock';
  const related = getRelatedProducts(product, 4);
  const usageGuide = getProductUsageGuide(product);

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addItem(product, {
      variantLabel: currentPack,
      unitPrice: currentPrice,
      quantity,
    });
  };

  const handleWishlist = () => {
    toggleWishlist(product.id);
  };

  return (
    <div className="container section">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: product.category, to: `/category/${product.categorySlug}` },
          { label: product.name },
        ]}
      />

      <div className={styles.layout}>
        <div
          className={styles.gallery}
          onMouseEnter={() => setIsGalleryHovered(true)}
          onMouseLeave={() => setIsGalleryHovered(false)}
        >
          <div
            className={styles.mainImgWrap}
            tabIndex={galleryImages.length > 1 ? 0 : undefined}
            aria-roledescription={galleryImages.length > 1 ? 'carousel' : undefined}
            aria-label={`${product.name} image gallery`}
            onWheel={handleGalleryWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={() => {
              if (dragStartXRef.current !== null) {
                dragStartXRef.current = null;
                setDragOffsetPx(0);
              }
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
            onKeyDown={(e) => {
              if (galleryImages.length <= 1) return;
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                showPrevImage();
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                showNextImage();
              }
            }}
          >
            <div
              className={styles.carouselTrack}
              data-testid="product-carousel-track"
              style={{
                transform:
                  dragOffsetPx === 0
                    ? `translateX(-${safeImageIdx * 100}%)`
                    : `translateX(calc(-${safeImageIdx * 100}% + ${dragOffsetPx}px))`,
                transition: dragOffsetPx !== 0 ? 'none' : undefined,
              }}
            >
              {galleryImages.map((imgSrc, idx) => (
                <div key={`${imgSrc}-${idx}`} className={styles.carouselSlide}>
                  <img
                    src={imgSrc}
                    alt={`${product.name} — view ${idx + 1} (${currentPack})`}
                    className={styles.mainImg}
                    width={640}
                    height={512}
                    draggable={false}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                  />
                </div>
              ))}
            </div>

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={showPrevImage}
                  className={`${styles.carouselArrow} ${styles.carouselArrowPrev}`}
                  aria-label={`Previous image of ${product.name}`}
                >
                  <ChevronLeft size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={showNextImage}
                  className={`${styles.carouselArrow} ${styles.carouselArrowNext}`}
                  aria-label={`Next image of ${product.name}`}
                >
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
                <span className={styles.carouselCount} aria-live="polite">
                  {safeImageIdx + 1} / {galleryImages.length}
                </span>
              </>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className={styles.thumbs} role="group" aria-label="Product gallery images">
              {galleryImages.map((imgSrc, idx) => (
                <button
                  key={`${imgSrc}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`${styles.thumbBtn} ${
                    idx === safeImageIdx ? styles.thumbActive : ''
                  }`}
                  aria-label={`Show image ${idx + 1} of ${product.name}`}
                  aria-pressed={idx === safeImageIdx}
                >
                  <img src={imgSrc} alt="" width={72} height={72} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={styles.info}>
          <div className={styles.badges}>
            <Link to={`/category/${product.categorySlug}`} className={styles.catLink}>
              {product.category}
            </Link>
            {isOutOfStock && <span className={styles.outOfStockBadge}>Out of Stock</span>}
          </div>

          <h1 className={styles.title}>{product.name}</h1>

          <div className={styles.priceRow}>
            <span className={`${styles.price} tabular-nums`}>{formatINR(totalPrice)}</span>
            {totalMrp && totalMrp > totalPrice && (
              <>
                <span className={`${styles.mrp} tabular-nums`}>{formatINR(totalMrp)}</span>
                <span
                  style={{
                    fontSize: 'var(--text-xs)',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--color-secondary-bg)',
                    color: 'var(--color-secondary)',
                  }}
                >
                  Save {Math.round(((totalMrp - totalPrice) / totalMrp) * 100)}%
                </span>
              </>
            )}
            <span className={styles.packLabel}>
              •{' '}
              {quantity > 1
                ? `${quantity} × ${currentPack} (${formatINR(currentPrice)} each)`
                : currentPack}
            </span>
          </div>

          <p className={styles.desc}>{product.description}</p>

          {product.variants && product.variants.length > 0 && (
            <div>
              <p className={styles.packLabel}>Select Pack Size:</p>
              <div className={styles.variants} role="group" aria-label="Select pack size">
                {product.variants.map((variant, idx) => (
                  <button
                    key={variant.label}
                    type="button"
                    onClick={() => setSelectedVariantIdx(idx)}
                    aria-pressed={idx === selectedVariantIdx}
                    className={`${styles.variantBtn} ${
                      idx === selectedVariantIdx ? styles.variantActive : ''
                    }`}
                  >
                    {variant.label} — {formatINR(variant.price)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={styles.purchaseRow}>
            <QuantityStepper
              value={quantity}
              itemName={product.name}
              onChange={setQuantity}
            />
            <Button size="lg" disabled={isOutOfStock} onClick={handleAddToCart}>
              <ShoppingBag size={18} aria-hidden="true" />
              {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={handleWishlist}
              aria-pressed={saved}
            >
              <Heart
                size={18}
                fill={saved ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              {saved ? 'Saved' : 'Save'}
            </Button>
          </div>

          <Button
            variant="whatsapp"
            size="lg"
            href={buildWhatsAppUrl(
              settings.contact.whatsapp,
              buildProductOrderMessage({
                brandName: settings.brandName,
                productName: product.name,
                packLabel: currentPack,
                quantity,
                unitPrice: currentPrice,
                totalPrice,
              }),
            )}
            onClick={() =>
              trackEvent('whatsapp_click', {
                location: 'product_detail',
                productId: product.id,
              })
            }
          >
            <WhatsAppIcon size={18} />
            Order on WhatsApp
          </Button>

          <div className={styles.detailsPanel}>
            <div>
              <h2 className={styles.detailHeading}>Ingredients</h2>
              <ul className={styles.ingredientList}>
                {product.ingredients.map((ing) => (
                  <li key={ing} className={styles.ingredientTag}>
                    {ing}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className={styles.detailHeading}>Storage Guidance</h2>
              <p>{product.storage}</p>
            </div>

            <div>
              <h2 className={styles.detailHeading}>Product Usage Guide</h2>
              <ul className={styles.usageGuideList}>
                {usageGuide.map((tip) => (
                  <li key={tip} className={styles.usageGuideItem}>
                    {tip}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className={styles.detailHeading}>Delivery &amp; Ordering</h2>
              <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
                Free shipping estimate on orders {formatINR(settings.freeShippingThreshold)}+ (standard estimate {formatINR(settings.demoShippingFee)}). {settings.demoNoticeShort}
              </p>
            </div>

            <div>
              <h2 className={styles.detailHeading}>Tags</h2>
              <div className={styles.ingredientList}>
                {product.tags.map((tag) => (
                  <span key={tag} className={styles.ingredientTag}>
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <ProductRating
          key={product.id}
          productId={product.id}
          productName={product.name}
          className={styles.ratingPanel}
        />
      </div>

      {related.length > 0 && (
        <section className={styles.relatedSection} aria-labelledby="related-heading">
          <div className="section-header">
            <h2 id="related-heading" className="section-title">
              Related Products
            </h2>
            <Button to={`/category/${product.categorySlug}`} variant="ghost">
              More in {product.category}
            </Button>
          </div>
          <ProductGrid products={related} mobileHorizontal />
        </section>
      )}

      <RecentlyViewedSection
        excludeProductId={product.id}
        viewedIds={recentlyViewedIds}
        onClear={() => setRecentlyViewedIds([])}
        className={styles.relatedSection}
      />
    </div>
  );
}
