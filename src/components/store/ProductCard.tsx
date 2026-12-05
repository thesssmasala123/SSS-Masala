import { Heart, Minus, Plus, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { useWishlist } from '../../context/WishlistContext';
import type { Product } from '../../types/store';
import { formatINR } from '../../utils/formatCurrency';
import { Button } from '../ui/Button';
import styles from './ProductCard.module.css';

export function ProductCard({ product }: { product: Product }) {
  const { items, addItem, updateQuantity, openDrawer } = useCart();
  const { showToast } = useToast();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);

  const saved = isWishlisted(product.id);
  const activeVariant = product.variants?.[selectedVariantIdx];
  const currentPrice = activeVariant?.price ?? product.price;
  const currentMrp = activeVariant?.mrp ?? product.mrp;
  const currentPack = activeVariant?.label ?? product.packSize;

  const cartEntry = items.find(
    (item) => item.productId === product.id && item.variantLabel === currentPack,
  );

  const discountPct =
    currentMrp && currentMrp > currentPrice
      ? Math.round(((currentMrp - currentPrice) / currentMrp) * 100)
      : 0;

  const handleAdd = () => {
    addItem(product, {
      variantLabel: currentPack,
      unitPrice: currentPrice,
      quantity: 1,
    });
    showToast(`Added ${product.name} (${currentPack}) to cart`, {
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
    <article className={styles.card}>
      <div className={styles.mediaLink}>
        <Link to={`/product/${product.slug}`} aria-label={`View ${product.name}`}>
          <img
            src={product.image}
            alt={`${product.name} — ${currentPack}`}
            className={styles.img}
            loading="lazy"
            width={400}
            height={300}
          />
        </Link>

        <div className={styles.badgeStack}>
          {discountPct > 0 && (
            <span className={styles.discountBadge}>{discountPct}% OFF</span>
          )}
          {product.bestSeller && (
            <span className={styles.bestsellerBadge}>Best Seller</span>
          )}
          {product.stockStatus === 'sample_limited' && (
            <span className={styles.limitedBadge}>Sample Limited</span>
          )}
        </div>

        <button
          type="button"
          className={`${styles.wishlistBtn} ${saved ? styles.wishlisted : ''}`}
          onClick={handleWishlist}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
        >
          <Heart size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.body}>
        <span className={styles.categoryLabel}>{product.category}</span>

        <Link to={`/product/${product.slug}`} className={styles.titleLink}>
          {product.name}
        </Link>

        <p className={styles.desc}>{product.description}</p>

        {product.variants && product.variants.length > 0 ? (
          <div className={styles.variantRow} role="group" aria-label={`Pack sizes for ${product.name}`}>
            {product.variants.map((variant, idx) => (
              <button
                key={variant.label}
                type="button"
                className={`${styles.variantPill} ${
                  idx === selectedVariantIdx ? styles.variantPillActive : ''
                }`}
                onClick={() => setSelectedVariantIdx(idx)}
                aria-pressed={idx === selectedVariantIdx}
              >
                {variant.label}
              </button>
            ))}
          </div>
        ) : (
          <span className={styles.packOnly}>{currentPack}</span>
        )}

        <div className={styles.footer}>
          <div className={styles.priceRow}>
            <div className={styles.priceWrap}>
              <span className={`${styles.price} tabular-nums`}>{formatINR(currentPrice)}</span>
              {currentMrp && currentMrp > currentPrice && (
                <span className={`${styles.mrp} tabular-nums`}>{formatINR(currentMrp)}</span>
              )}
            </div>
            {currentMrp && currentMrp > currentPrice && (
              <span className={styles.saveText}>
                Save {formatINR(currentMrp - currentPrice)}
              </span>
            )}
          </div>

          {cartEntry ? (
            <div className={styles.inCartControls}>
              <div className={styles.cardStepper}>
                <button
                  type="button"
                  className={styles.stepBtn}
                  onClick={() =>
                    updateQuantity(product.id, currentPack, cartEntry.quantity - 1)
                  }
                  aria-label={`Decrease quantity of ${product.name}`}
                >
                  <Minus size={14} aria-hidden="true" />
                </button>
                <span className={`${styles.stepQty} tabular-nums`}>
                  {cartEntry.quantity}
                </span>
                <button
                  type="button"
                  className={styles.stepBtn}
                  onClick={() =>
                    updateQuantity(product.id, currentPack, cartEntry.quantity + 1)
                  }
                  aria-label={`Increase quantity of ${product.name}`}
                >
                  <Plus size={14} aria-hidden="true" />
                </button>
              </div>
              <button type="button" className={styles.inCartLink} onClick={openDrawer}>
                In Cart (View)
              </button>
            </div>
          ) : (
            <Button size="sm" fullWidth onClick={handleAdd} aria-label={`Add ${product.name} to cart`}>
              <ShoppingBag size={15} aria-hidden="true" />
              Add to Cart
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
