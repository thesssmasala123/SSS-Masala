import { Heart, PackageX, ShoppingBag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { ProductGrid } from '../components/store/ProductGrid';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { InlineMessage } from '../components/ui/InlineMessage';
import { QuantityStepper } from '../components/ui/QuantityStepper';
import { SITE_CONFIG } from '../config/site';
import { useCart } from '../context/CartContext';
import { useCatalogue } from '../context/CatalogueContext';
import { useToast } from '../context/ToastContext';
import { useWishlist } from '../context/WishlistContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { trackEvent } from '../services/analyticsService';
import { formatINR } from '../utils/formatCurrency';
import styles from './ProductDetailPage.module.css';

export function ProductDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { getProductBySlug, getRelatedProducts } = useCatalogue();
  const product = getProductBySlug(slug);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const { addItem } = useCart();
  const { showToast } = useToast();
  const { isWishlisted, toggleWishlist } = useWishlist();

  useEffect(() => {
    setSelectedImageIdx(0);
    setSelectedVariantIdx(0);
    setQuantity(1);
    if (product) {
      trackEvent('product_view', { productId: product.id, slug: product.slug });
    }
  }, [slug, product]);

  usePageMeta({
    title: product ? `${product.name} (${product.packSize})` : 'Product Not Found',
    description:
      product?.description ??
      'The requested sample product could not be found in our catalogue.',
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
  const activeImage = galleryImages[selectedImageIdx] ?? product.image;
  const activeVariant = product.variants?.[selectedVariantIdx];
  const currentPrice = activeVariant?.price ?? product.price;
  const currentMrp = activeVariant?.mrp ?? product.mrp;
  const currentPack = activeVariant?.label ?? product.packSize;
  const totalPrice = currentPrice * quantity;
  const totalMrp = currentMrp ? currentMrp * quantity : undefined;
  const saved = isWishlisted(product.id);
  const related = getRelatedProducts(product, 4);

  const handleAddToCart = () => {
    addItem(product, {
      variantLabel: currentPack,
      unitPrice: currentPrice,
      quantity,
    });
    showToast(`Added ${quantity} × ${product.name} (${currentPack}) to cart`, {
      actionLabel: 'View Cart',
      actionTo: '/cart',
    });
  };

  const handleWishlist = () => {
    const nowSaved = toggleWishlist(product.id);
    showToast(
      nowSaved
        ? `Saved ${product.name} to wishlist`
        : `Removed ${product.name} from wishlist`,
      { tone: 'info' },
    );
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
        <div className={styles.gallery}>
          <div className={styles.mainImgWrap}>
            <img
              src={activeImage}
              alt={`${product.name} — ${currentPack}`}
              className={styles.mainImg}
              width={640}
              height={480}
              loading="eager"
            />
          </div>

          {galleryImages.length > 1 && (
            <div className={styles.thumbs} role="group" aria-label="Product gallery images">
              {galleryImages.map((imgSrc, idx) => (
                <button
                  key={`${imgSrc}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`${styles.thumbBtn} ${
                    idx === selectedImageIdx ? styles.thumbActive : ''
                  }`}
                  aria-label={`Show image ${idx + 1} of ${product.name}`}
                  aria-pressed={idx === selectedImageIdx}
                >
                  <img src={imgSrc} alt="" width={84} height={63} />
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
            <span
              className={`${styles.stockBadge} ${
                product.stockStatus === 'sample_limited' ? styles.stockLimited : ''
              }`}
            >
              {product.stockStatus === 'sample_limited'
                ? 'Sample Stock: Limited (Demo)'
                : 'Sample Stock: Available (Demo)'}
            </span>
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
            <Button size="lg" onClick={handleAddToCart}>
              <ShoppingBag size={18} aria-hidden="true" />
              Add to Cart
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

          <div className={styles.detailsPanel}>
            <div>
              <h2 className={styles.detailHeading}>Ingredients (Sample Listing)</h2>
              <ul className={styles.ingredientList}>
                {product.ingredients.map((ing) => (
                  <li key={ing} className={styles.ingredientTag}>
                    {ing}
                  </li>
                ))}
              </ul>
              <p className={styles.sampleFootnote}>
                Sample product content for static preview; verify final recipe, weights, and FSSAI details before launch.
              </p>
            </div>

            {product.allergenNote && (
              <InlineMessage tone="warning" title="Allergen Note (Sample)">
                {product.allergenNote}
              </InlineMessage>
            )}

            <div>
              <h2 className={styles.detailHeading}>Storage Guidance</h2>
              <p>{product.storage}</p>
            </div>

            <div>
              <h2 className={styles.detailHeading}>Delivery &amp; Ordering</h2>
              <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
                Free shipping estimate on orders {formatINR(SITE_CONFIG.freeShippingThreshold)}+ (standard estimate {formatINR(SITE_CONFIG.demoShippingFee)}). {SITE_CONFIG.demoNoticeShort}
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
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  );
}
