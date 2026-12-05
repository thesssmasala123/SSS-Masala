import { Heart, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { useWishlist } from '../../context/WishlistContext';
import type { Product } from '../../types/store';
import { formatINR } from '../../utils/formatCurrency';
import { Button } from '../ui/Button';
import styles from './ProductCard.module.css';

export function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart();
  const { showToast } = useToast();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const saved = isWishlisted(product.id);

  const handleAdd = () => {
    addItem(product, {
      variantLabel: product.packSize,
      unitPrice: product.price,
      quantity: 1,
    });
    showToast(`Added ${product.name} (${product.packSize}) to cart`, {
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
            alt={`${product.name} — ${product.packSize}`}
            className={styles.img}
            loading="lazy"
            width={400}
            height={300}
          />
        </Link>

        {product.stockStatus === 'sample_limited' && (
          <span className={styles.badge}>Sample Limited</span>
        )}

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
        <div className={styles.metaRow}>
          <span>{product.category}</span>
          <span className={styles.packSize}>{product.packSize}</span>
        </div>

        <Link to={`/product/${product.slug}`} className={styles.titleLink}>
          {product.name}
        </Link>

        <p className={styles.desc}>{product.description}</p>

        <div className={styles.footer}>
          <div className={styles.priceWrap}>
            <span className={`${styles.price} tabular-nums`}>{formatINR(product.price)}</span>
            {product.mrp && product.mrp > product.price && (
              <span className={`${styles.mrp} tabular-nums`}>{formatINR(product.mrp)}</span>
            )}
          </div>

          <Button size="sm" onClick={handleAdd} aria-label={`Add ${product.name} to cart`}>
            <ShoppingBag size={15} aria-hidden="true" />
            Add
          </Button>
        </div>
      </div>
    </article>
  );
}
