import { Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CartItem as CartItemType } from '../../types/store';
import { formatINR } from '../../utils/formatCurrency';
import { QuantityStepper } from '../ui/QuantityStepper';
import styles from './CartItem.module.css';

interface CartItemProps {
  item: CartItemType;
  compact?: boolean;
  onQuantityChange: (nextQty: number) => void;
  onRemove: () => void;
  onNavigate?: () => void;
}

export function CartItem({
  item,
  compact = false,
  onQuantityChange,
  onRemove,
  onNavigate,
}: CartItemProps) {
  return (
    <div className={styles.item}>
      <Link to={`/product/${item.slug}`} onClick={onNavigate}>
        <img
          src={item.image}
          alt={item.name}
          className={styles.thumb}
          width={96}
          height={72}
        />
      </Link>

      <div className={styles.content}>
        <div className={styles.topRow}>
          <div>
            <Link to={`/product/${item.slug}`} className={styles.title} onClick={onNavigate}>
              {item.name}
            </Link>
            <p className={styles.variant}>Pack: {item.variantLabel}</p>
            {!compact && (
              <p className={`${styles.unitPrice} tabular-nums`}>
                Unit price: {formatINR(item.unitPrice)}
              </p>
            )}
          </div>
          <span className={`${styles.lineTotal} tabular-nums`}>
            {formatINR(item.unitPrice * item.quantity)}
          </span>
        </div>

        <div className={styles.bottomRow}>
          <div className={styles.controls}>
            <QuantityStepper
              value={item.quantity}
              itemName={`${item.name} (${item.variantLabel})`}
              onChange={onQuantityChange}
            />
          </div>
          <button
            type="button"
            className={styles.removeBtn}
            onClick={onRemove}
            aria-label={`Remove ${item.name} (${item.variantLabel}) from cart`}
          >
            <Trash2 size={14} aria-hidden="true" />
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}
