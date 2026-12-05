import { ArrowRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { formatINR } from '../../utils/formatCurrency';
import styles from './FloatingCartBar.module.css';

const HIDDEN_PATHS = ['/cart', '/checkout', '/order-confirmation'];

export function FloatingCartBar() {
  const { pathname } = useLocation();
  const { items, totalItems, subtotal, openDrawer } = useCart();

  if (totalItems === 0 || HIDDEN_PATHS.includes(pathname)) {
    return null;
  }

  const previewThumbs = items.slice(0, 3);
  const itemNamesPreview = items
    .slice(0, 2)
    .map((item) => `${item.name} ×${item.quantity}`)
    .join(', ');
  const extraCount = items.length > 2 ? ` +${items.length - 2} more` : '';

  return (
    <div className={styles.barWrap} role="region" aria-label="Added cart items quick bar">
      <div className={styles.bar}>
        <div className={styles.left}>
          <div className={styles.thumbs} aria-hidden="true">
            {previewThumbs.map((item) => (
              <img
                key={`${item.productId}-${item.variantLabel}`}
                src={item.image}
                alt=""
                className={styles.thumb}
                width={38}
                height={38}
              />
            ))}
          </div>

          <div className={styles.info}>
            <p className={`${styles.headline} tabular-nums`}>
              <span>
                {totalItems} {totalItems === 1 ? 'item' : 'items'} in Cart
              </span>
              <span aria-hidden="true">•</span>
              <span>{formatINR(subtotal)}</span>
            </p>
            <p className={styles.sub}>
              {itemNamesPreview}
              {extraCount}
            </p>
          </div>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.previewBtn}
            onClick={openDrawer}
          >
            See Added Items
          </button>
          <Link to="/cart" className={styles.cartLinkBtn}>
            Open Cart <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
