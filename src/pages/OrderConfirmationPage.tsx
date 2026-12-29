import { ClipboardList } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { InlineMessage } from '../components/ui/InlineMessage';
import { WhatsAppIcon } from '../components/ui/WhatsAppIcon';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { trackEvent } from '../services/analyticsService';
import { getLastSavedOrder } from '../services/checkoutService';
import type { OrderRecord } from '../types/store';
import { formatINR } from '../utils/formatCurrency';
import { formatDateTimeIST } from '../utils/formatOrderTiming';
import { buildOrderConfirmationMessage, buildWhatsAppUrl } from '../utils/whatsapp';
import styles from './OrderConfirmationPage.module.css';

interface ConfirmationLocationState {
  order?: OrderRecord;
}

export function OrderConfirmationPage() {
  usePageMeta({
    title: 'Order Confirmation',
    description:
      'Order confirmation summary saved by the THE SSS MASALA & KIRANA storefront.',
    noIndex: true,
  });

  const { settings } = useSiteSettings();
  const location = useLocation();
  const state = location.state as ConfirmationLocationState | null;
  const order = state?.order ?? getLastSavedOrder();

  if (!order) {
    return (
      <div className="container section">
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'Order Confirmation' },
          ]}
        />
        <EmptyState
          icon={<ClipboardList size={28} />}
          title="No order summary found"
          description="Submit checkout with items in your cart to place an order or enquiry."
          actions={
            <>
              <Button to="/shop">Return to Shop</Button>
              <Button to="/" variant="secondary">
                Back to Home
              </Button>
            </>
          }
        />
      </div>
    );
  }

  const paymentLabel =
    order.paymentMethod === 'enquiry' ? 'Order Enquiry' : 'Cash on Delivery';

  return (
    <div className="container section">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Order Confirmation' },
        ]}
      />

      <div className={styles.wrap}>
        <InlineMessage tone="success" title="Order Recorded — Confirmation Summary">
          Your order ({paymentLabel}) has been saved to our database. No online card or UPI payment was charged on this website.
        </InlineMessage>

        <div className={styles.card}>
          <div className={styles.header}>
            <div>
              <span className={styles.badge}>{paymentLabel}</span>
              <h1 className={styles.title}>Thank you, {order.customer.fullName}</h1>
            </div>
            <div className={styles.refBox}>
              <div>Order Reference</div>
              <strong className="tabular-nums">{order.referenceId}</strong>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: 4 }}>
                Placed: {formatDateTimeIST(order.createdAt)}
              </div>
            </div>
          </div>

          <div>
            <h2>Delivery Summary</h2>
            <p style={{ color: 'var(--color-text-muted)', marginTop: 'var(--space-1)' }}>
              {order.customer.address}, {order.customer.city}, {order.customer.state} —{' '}
              {order.customer.postalCode}
            </p>
            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
              Email: {order.customer.email}
            </p>
          </div>

          <div>
            <h2 style={{ marginBottom: 'var(--space-3)' }}>Items Included</h2>
            <ul className={styles.itemsList}>
              {order.items.map((item) => (
                <li
                  key={`${item.productId}-${item.variantLabel}`}
                  className={styles.itemRow}
                >
                  <span>
                    {item.name} ({item.variantLabel}) × {item.quantity}
                  </span>
                  <span className="tabular-nums">
                    {formatINR(item.unitPrice * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className={styles.totals}>
            <div className={styles.totalLine}>
              <span>Subtotal</span>
              <span className="tabular-nums">{formatINR(order.subtotal)}</span>
            </div>
            <div className={styles.totalLine}>
              <span>Shipping estimate</span>
              <span className="tabular-nums">
                {order.shippingEstimate === 0
                  ? 'Free'
                  : formatINR(order.shippingEstimate)}
              </span>
            </div>
            <div className={`${styles.totalLine} ${styles.grand}`}>
              <span>Estimated Total</span>
              <span className="tabular-nums">{formatINR(order.totalEstimate)}</span>
            </div>
          </div>

          <div className={styles.actions}>
            <Button
              variant="whatsapp"
              size="lg"
              href={buildWhatsAppUrl(
                settings.contact.whatsapp,
                buildOrderConfirmationMessage({
                  brandName: settings.brandName,
                  order,
                }),
              )}
              onClick={() =>
                trackEvent('whatsapp_click', {
                  location: 'order_confirmation',
                  referenceId: order.referenceId,
                })
              }
            >
              <WhatsAppIcon size={18} />
              Share Order on WhatsApp
            </Button>
            <Button to="/account" variant="secondary" size="lg">
              Track My Orders
            </Button>
            <Button to="/shop" size="lg">
              Return to Shop
            </Button>
            <Button to="/" variant="secondary" size="lg">
              Back to Home
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
