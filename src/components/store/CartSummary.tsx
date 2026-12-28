import { useAuth } from '../../context/AuthContext';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import { trackEvent } from '../../services/analyticsService';
import type { CartItem } from '../../types/store';
import { formatINR } from '../../utils/formatCurrency';
import { buildCartOrderMessage, buildWhatsAppUrl } from '../../utils/whatsapp';
import { Button } from '../ui/Button';
import { WhatsAppIcon } from '../ui/WhatsAppIcon';
import styles from './CartSummary.module.css';

interface CartSummaryProps {
  totalItems: number;
  subtotal: number;
  shippingEstimate: number;
  totalEstimate: number;
  freeShippingRemaining: number;
  items?: CartItem[];
  showCheckoutCta?: boolean;
  onActionClick?: () => void;
}

export function CartSummary({
  totalItems,
  subtotal,
  shippingEstimate,
  totalEstimate,
  freeShippingRemaining,
  items = [],
  showCheckoutCta = true,
  onActionClick,
}: CartSummaryProps) {
  const { user } = useAuth();
  const { settings } = useSiteSettings();
  return (
    <aside className={styles.box} aria-label="Cart summary">
      <h2 className={styles.heading}>Order Estimate</h2>

      <div className={styles.rows}>
        <div className={styles.row}>
          <span className={styles.muted}>Items ({totalItems})</span>
          <span className="tabular-nums">{formatINR(subtotal)}</span>
        </div>
        <div className={styles.row}>
          <span className={styles.muted}>Shipping estimate</span>
          <span className="tabular-nums">
            {shippingEstimate === 0 ? 'Free' : formatINR(shippingEstimate)}
          </span>
        </div>
        <div className={`${styles.row} ${styles.totalRow}`}>
          <span>Estimated Total</span>
          <span className="tabular-nums">{formatINR(totalEstimate)}</span>
        </div>
      </div>

      {subtotal > 0 && freeShippingRemaining > 0 ? (
        <p className={styles.shippingTip}>
          Add {formatINR(freeShippingRemaining)} more for free shipping (orders{' '}
          {formatINR(settings.freeShippingThreshold)}+).
        </p>
      ) : subtotal > 0 ? (
        <p className={styles.shippingTip}>
          Qualifies for free shipping estimate ({formatINR(settings.freeShippingThreshold)}+).
        </p>
      ) : null}

      {showCheckoutCta && (
        <>
          <Button to="/checkout" size="lg" fullWidth onClick={onActionClick}>
            Proceed to Checkout
          </Button>
          {!user && (
            <p className={styles.demoNote}>
              Login or Sign Up is required at checkout to place orders and track your items.
            </p>
          )}
          {items.length > 0 && (
            <Button
              variant="whatsapp"
              size="md"
              fullWidth
              href={buildWhatsAppUrl(
                settings.contact.whatsapp,
                buildCartOrderMessage({
                  brandName: settings.brandName,
                  items,
                  subtotal,
                  shippingEstimate,
                  totalEstimate,
                }),
              )}
              onClick={() => {
                trackEvent('whatsapp_click', { location: 'cart_summary', totalItems });
                onActionClick?.();
              }}
            >
              <WhatsAppIcon size={17} />
              Order via WhatsApp
            </Button>
          )}
          <Button to="/shop" variant="secondary" fullWidth onClick={onActionClick}>
            Continue Shopping
          </Button>
        </>
      )}

      <p className={styles.demoNote}>{settings.demoNoticeShort}</p>
    </aside>
  );
}
