import { ExternalLink, ShoppingBag } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { FormField } from '../components/ui/FormField';
import { InlineMessage } from '../components/ui/InlineMessage';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { trackEvent } from '../services/analyticsService';
import { submitOrderToApi } from '../services/checkoutService';
import type { CheckoutFormData, PaymentMethod, SavedAddress } from '../types/store';
import { formatINR } from '../utils/formatCurrency';
import { validateCheckoutForm, type FieldErrors } from '../utils/validators';
import styles from './CheckoutPage.module.css';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'West Bengal',
  'Other Indian State / UT',
];

const INITIAL_FORM: CheckoutFormData = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  postalCode: '',
};

export function CheckoutPage() {
  usePageMeta({
    title: 'Checkout — Cash on Delivery & Order Enquiry',
    description:
      'Submit your order with Cash on Delivery or Order Enquiry. Saved securely to our MongoDB order system with zero online card/UPI processing.',
  });

  const navigate = useNavigate();
  const { user } = useAuth();
  const { items, subtotal, shippingEstimate, totalEstimate, clearCart } = useCart();
  const [formData, setFormData] = useState<CheckoutFormData>(INITIAL_FORM);

  useEffect(() => {
    if (!user) return;
    setFormData((prev) => ({
      ...prev,
      fullName: prev.fullName || user.fullName,
      email: prev.email || user.email,
      phone: prev.phone || user.phone || '',
      ...(user.savedAddresses[0] && !prev.address
        ? {
            address: user.savedAddresses[0].address,
            city: user.savedAddresses[0].city,
            state: user.savedAddresses[0].state,
            postalCode: user.savedAddresses[0].postalCode,
          }
        : {}),
    }));
  }, [user]);

  const applySavedAddress = (addr: SavedAddress) => {
    setFormData((prev) => ({
      ...prev,
      fullName: addr.fullName || prev.fullName,
      phone: addr.phone || prev.phone,
      address: addr.address,
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
    }));
  };
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [errors, setErrors] = useState<FieldErrors<CheckoutFormData>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const handleFieldChange = (field: keyof CheckoutFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitError) setSubmitError('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitAttempted(true);
    setSubmitError('');

    const validationErrors = validateCheckoutForm(formData);
    setErrors(validationErrors);

    const errorKeys = Object.keys(validationErrors) as (keyof CheckoutFormData)[];
    if (errorKeys.length > 0) {
      const firstInvalid = document.getElementById(`checkout-${errorKeys[0]}`);
      firstInvalid?.focus();
      return;
    }

    try {
      setIsSubmitting(true);
      const savedOrder = await submitOrderToApi(formData, items, paymentMethod);
      trackEvent('demo_checkout_complete', {
        itemCount: items.length,
        totalEstimate: savedOrder.totalEstimate,
      });
      clearCart();
      navigate('/order-confirmation', { state: { order: savedOrder } });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to save order right now. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="container section">
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'Cart', to: '/cart' },
            { label: 'Checkout' },
          ]}
        />
        <EmptyState
          icon={<ShoppingBag size={28} />}
          title="Add products before checkout"
          description="Your cart is currently empty. Add spice powders, masalas, batters, or pickles to place an order."
          actions={<Button to="/shop">Browse Products</Button>}
        />
      </div>
    );
  }

  return (
    <div className={`container ${styles.checkoutPage}`}>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Cart', to: '/cart' },
          { label: 'Checkout' },
        ]}
      />

      <h1 className={styles.title}>Checkout</h1>

      <InlineMessage
        tone="info"
        title="Cash on Delivery & Order Enquiry — No Online Payment Gateway"
        className={styles.notice}
      >
        Your order details are saved directly to our order database for confirmation. No credit card, debit card, or UPI credentials are collected on this website.
      </InlineMessage>

      <div className={styles.layout}>
        <form className={styles.formCard} onSubmit={handleSubmit} noValidate>
          <h2>Contact &amp; Delivery Details</h2>

          {!user ? (
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
              Ordering as guest —{' '}
              <Link to="/login?redirect=/checkout" style={{ color: 'var(--color-primary)', textDecoration: 'underline' }}>
                Sign in
              </Link>{' '}
              to autofill saved addresses and track orders in your account.
            </p>
          ) : (
            user.savedAddresses.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                {user.savedAddresses.map((addr) => (
                  <Button
                    key={addr.id}
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => applySavedAddress(addr)}
                  >
                    Use {addr.label}: {addr.city} ({addr.postalCode})
                  </Button>
                ))}
              </div>
            )
          )}

          {submitAttempted && Object.keys(errors).length > 0 && (
            <InlineMessage tone="error" title="Please check highlighted fields">
              Complete all required delivery fields before submitting your order.
            </InlineMessage>
          )}

          {submitError && (
            <InlineMessage tone="error" title="Could not save order">
              {submitError}
            </InlineMessage>
          )}

          <div className={styles.row2}>
            <FormField
              id="checkout-fullName"
              label="Full Name"
              required
              error={errors.fullName}
            >
              <input
                id="checkout-fullName"
                type="text"
                autoComplete="name"
                placeholder="e.g. Aarav Sharma"
                value={formData.fullName}
                onChange={(e) => handleFieldChange('fullName', e.target.value)}
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? 'checkout-fullName-error' : undefined}
              />
            </FormField>

            <FormField
              id="checkout-email"
              label="Email Address"
              required
              error={errors.email}
            >
              <input
                id="checkout-email"
                type="email"
                autoComplete="email"
                placeholder="e.g. name@example.com"
                value={formData.email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'checkout-email-error' : undefined}
              />
            </FormField>
          </div>

          <FormField
            id="checkout-phone"
            label="Phone / Mobile Number"
            helperText="10-digit mobile number for order confirmation & delivery updates"
            error={errors.phone}
          >
            <input
              id="checkout-phone"
              type="tel"
              autoComplete="tel"
              placeholder="e.g. 9876543210"
              value={formData.phone}
              onChange={(e) => handleFieldChange('phone', e.target.value)}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={
                errors.phone ? 'checkout-phone-error' : 'checkout-phone-helper'
              }
            />
          </FormField>

          <FormField
            id="checkout-address"
            label="Street Address"
            required
            error={errors.address}
          >
            <input
              id="checkout-address"
              type="text"
              autoComplete="street-address"
              placeholder="House / Flat No., Street, Locality"
              value={formData.address}
              onChange={(e) => handleFieldChange('address', e.target.value)}
              aria-invalid={Boolean(errors.address)}
              aria-describedby={errors.address ? 'checkout-address-error' : undefined}
            />
          </FormField>

          <div className={styles.row2}>
            <FormField
              id="checkout-city"
              label="City"
              required
              error={errors.city}
            >
              <input
                id="checkout-city"
                type="text"
                autoComplete="address-level2"
                placeholder="e.g. Hyderabad"
                value={formData.city}
                onChange={(e) => handleFieldChange('city', e.target.value)}
                aria-invalid={Boolean(errors.city)}
                aria-describedby={errors.city ? 'checkout-city-error' : undefined}
              />
            </FormField>

            <FormField
              id="checkout-state"
              label="State"
              required
              error={errors.state}
            >
              <select
                id="checkout-state"
                value={formData.state}
                onChange={(e) => handleFieldChange('state', e.target.value)}
                aria-invalid={Boolean(errors.state)}
                aria-describedby={errors.state ? 'checkout-state-error' : undefined}
              >
                <option value="">Select state...</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField
            id="checkout-postalCode"
            label="PIN Code"
            required
            helperText="6-digit Indian postal code"
            error={errors.postalCode}
          >
            <input
              id="checkout-postalCode"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="e.g. 500001"
              value={formData.postalCode}
              onChange={(e) => handleFieldChange('postalCode', e.target.value)}
              aria-invalid={Boolean(errors.postalCode)}
              aria-describedby={
                errors.postalCode
                  ? 'checkout-postalCode-error'
                  : 'checkout-postalCode-helper'
              }
            />
          </FormField>

          <div>
            <p style={{ fontSize: 'var(--text-sm)', fontWeight: 700, marginBottom: 'var(--space-2)' }}>
              Order &amp; Payment Preference
            </p>
            <div className={styles.paymentOptions} role="radiogroup" aria-label="Order method">
              <label
                className={`${styles.paymentCard} ${
                  paymentMethod === 'cod' ? styles.paymentCardActive : ''
                }`}
              >
                <input
                  type="radio"
                  name="payment-method"
                  value="cod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                />
                <span>
                  <span className={styles.paymentTitle}>Cash on Delivery</span>
                  <span className={styles.paymentSub}>
                    Pay upon delivery once dispatch is confirmed.
                  </span>
                </span>
              </label>

              <label
                className={`${styles.paymentCard} ${
                  paymentMethod === 'enquiry' ? styles.paymentCardActive : ''
                }`}
              >
                <input
                  type="radio"
                  name="payment-method"
                  value="enquiry"
                  checked={paymentMethod === 'enquiry'}
                  onChange={() => setPaymentMethod('enquiry')}
                />
                <span>
                  <span className={styles.paymentTitle}>Order Enquiry</span>
                  <span className={styles.paymentSub}>
                    Request confirmation &amp; delivery schedule first.
                  </span>
                </span>
              </label>
            </div>
          </div>

          <Button type="submit" size="lg" fullWidth disabled={isSubmitting}>
            {isSubmitting ? 'Saving Order...' : 'Place Order'}
          </Button>
        </form>

        <div className={styles.rightColumn}>
          <aside className={styles.summaryCard} aria-label="Order summary">
            <h2>Order Summary ({items.length})</h2>
            <ul className={styles.summaryList}>
              {items.map((item) => (
                <li
                  key={`${item.productId}-${item.variantLabel}`}
                  className={styles.summaryItem}
                >
                  <div>
                    <p>{item.name}</p>
                    <p className={styles.summaryItemMeta}>
                      {item.variantLabel} × {item.quantity}
                    </p>
                  </div>
                  <span className="tabular-nums">
                    {formatINR(item.unitPrice * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className={styles.totals}>
              <div className={styles.totalRow}>
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(subtotal)}</span>
              </div>
              <div className={styles.totalRow}>
                <span>Shipping estimate</span>
                <span className="tabular-nums">
                  {shippingEstimate === 0 ? 'Free' : formatINR(shippingEstimate)}
                </span>
              </div>
              <div className={`${styles.totalRow} ${styles.grandTotal}`}>
                <span>Estimated Total</span>
                <span className="tabular-nums">{formatINR(totalEstimate)}</span>
              </div>
            </div>

            <Button to="/cart" variant="ghost" size="sm">
              Edit Cart
            </Button>
          </aside>

          <a
            href="https://www.mstechhive.com"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.partnerBanner}
            aria-label="MS Tech Hive — Software, Websites and Business Technology Partner"
          >
            <div className={styles.partnerGlow} aria-hidden="true" />
            <div className={styles.partnerTopRow}>
              <span className={styles.partnerEyebrow}>Technology Partner</span>
              <span className={styles.partnerSitePill}>
                <span>mstechhive.com</span>
                <ExternalLink size={12} aria-hidden="true" />
              </span>
            </div>

            <div className={styles.partnerBrandRow}>
              <div className={styles.partnerHiveBadge} aria-hidden="true">
                <svg viewBox="0 0 36 36" width="28" height="28" fill="none">
                  <path
                    d="M18 3L30.99 10.5V25.5L18 33L5.01 25.5V10.5L18 3Z"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    fill="rgba(245, 194, 92, 0.16)"
                  />
                  <path
                    d="M18 9.5L25.36 13.75V22.25L18 26.5L10.64 22.25V13.75L18 9.5Z"
                    fill="currentColor"
                  />
                </svg>
              </div>
              <div>
                <p className={styles.partnerName}>MS Tech Hive</p>
                <p className={styles.partnerTagline}>
                  Websites • Mobile Apps • MS Billing &amp; E-Commerce Solutions
                </p>
              </div>
            </div>

            <div className={styles.partnerHighlights} aria-hidden="true">
              <span className={styles.partnerChip}>Custom E-Commerce Websites</span>
              <span className={styles.partnerChip}>Android &amp; iOS Apps</span>
              <span className={styles.partnerChip}>MS Billing &amp; POS Systems</span>
              <span className={styles.partnerChip}>WhatsApp &amp; Cloud Setup</span>
            </div>

            <div className={styles.partnerFooterRow}>
              <span>Custom Storefronts &amp; IT Services • Kadapa, AP</span>
              <span className={styles.partnerCta}>Visit MS Tech Hive →</span>
            </div>
          </a>
        </div>
      </div>
    </div>
  );
}
