import { SITE_CONFIG } from '../../config/site';
import { formatINR } from '../../utils/formatCurrency';
import { Button } from '../ui/Button';
import styles from './CartSummary.module.css';

interface CartSummaryProps {
  totalItems: number;
  subtotal: number;
  shippingEstimate: number;
  totalEstimate: number;
  freeShippingRemaining: number;
  showCheckoutCta?: boolean;
  onActionClick?: () => void;
}

export function CartSummary({
  totalItems,
  subtotal,
  shippingEstimate,
  totalEstimate,
  freeShippingRemaining,
  showCheckoutCta = true,
  onActionClick,
}: CartSummaryProps) {
  return (
    <aside className={styles.box} aria-label="Cart summary">
      <h2 className={styles.heading}>Order Estimate</h2>

      <div className={styles.rows}>
        <div className={styles.row}>
          <span className={styles.muted}>Items ({totalItems})</span>
          <span className="tabular-nums">{formatINR(subtotal)}</span>
        </div>
        <div className={styles.row}>
          <span className={styles.muted}>Demo shipping estimate</span>
          <span className="tabular-nums">
            {shippingEstimate === 0 ? 'Free (Demo)' : formatINR(shippingEstimate)}
          </span>
        </div>
        <div className={`${styles.row} ${styles.totalRow}`}>
          <span>Estimated Total</span>
          <span className="tabular-nums">{formatINR(totalEstimate)}</span>
        </div>
      </div>

      {subtotal > 0 && freeShippingRemaining > 0 ? (
        <p className={styles.shippingTip}>
          Add {formatINR(freeShippingRemaining)} more for free demo shipping estimate (threshold{' '}
          {formatINR(SITE_CONFIG.freeShippingThreshold)}).
        </p>
      ) : subtotal > 0 ? (
        <p className={styles.shippingTip}>
          Qualifies for free demo shipping estimate ({formatINR(SITE_CONFIG.freeShippingThreshold)}+).
        </p>
      ) : null}

      {showCheckoutCta && (
        <>
          <Button to="/checkout" size="lg" fullWidth onClick={onActionClick}>
            Proceed to Demo Checkout
          </Button>
          <Button to="/shop" variant="secondary" fullWidth onClick={onActionClick}>
            Continue Shopping
          </Button>
        </>
      )}

      <p className={styles.demoNote}>{SITE_CONFIG.demoNoticeShort}</p>
    </aside>
  );
}
