import { ArrowRight, ShoppingBag } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatINR } from '../../utils/formatCurrency';
import { Button } from '../ui/Button';
import styles from './ActiveCartBanner.module.css';

export function ActiveCartBanner() {
  const { items, totalItems, subtotal, openDrawer } = useCart();

  if (totalItems === 0) {
    return null;
  }

  return (
    <div className={styles.banner} role="region" aria-label="Items currently in your cart">
      <div className={styles.left}>
        <div className={styles.summaryLine}>
          <ShoppingBag size={17} className={styles.icon} aria-hidden="true" />
          <span className="tabular-nums">
            {totalItems} {totalItems === 1 ? 'item' : 'items'} in Cart
          </span>
          <span className={`${styles.totalTag} tabular-nums`}>
            Subtotal: {formatINR(subtotal)}
          </span>
        </div>

        <div className={styles.itemPills}>
          {items.map((item) => (
            <span
              key={`${item.productId}-${item.variantLabel}`}
              className={styles.itemPill}
            >
              <img
                src={item.image}
                alt=""
                className={styles.pillThumb}
                width={22}
                height={22}
              />
              <span>
                {item.name} ({item.variantLabel}) × {item.quantity}
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className={styles.actions}>
        <Button variant="secondary" size="sm" onClick={openDrawer}>
          See Added Items
        </Button>
        <Button to="/cart" size="sm">
          Open Cart <ArrowRight size={14} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
