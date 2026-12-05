import { ShoppingBag } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { FormField } from '../components/ui/FormField';
import { InlineMessage } from '../components/ui/InlineMessage';
import { useCart } from '../context/CartContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { trackEvent } from '../services/analyticsService';
import { createDemoOrder } from '../services/checkoutService';
import type { CheckoutFormData } from '../types/store';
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
    title: 'Demo Checkout (No Payment)',
    description:
      'Preview checkout form layout and validation. No real order is placed and no payment information is collected.',
  });

  const navigate = useNavigate();
  const { items, subtotal, shippingEstimate, totalEstimate, clearCart } = useCart();
  const [formData, setFormData] = useState<CheckoutFormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<FieldErrors<CheckoutFormData>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const handleFieldChange = (field: keyof CheckoutFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitAttempted(true);

    const validationErrors = validateCheckoutForm(formData);
    setErrors(validationErrors);

    const errorKeys = Object.keys(validationErrors) as (keyof CheckoutFormData)[];
    if (errorKeys.length > 0) {
      const firstInvalid = document.getElementById(`checkout-${errorKeys[0]}`);
      firstInvalid?.focus();
      return;
    }

    const demoOrder = createDemoOrder(formData, items, subtotal, shippingEstimate);
    trackEvent('demo_checkout_complete', {
      itemCount: items.length,
      totalEstimate: demoOrder.totalEstimate,
    });
    clearCart();
    navigate('/order-confirmation', { state: { demoOrder } });
  };

  if (items.length === 0) {
    return (
      <div className="container section">
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'Cart', to: '/cart' },
            { label: 'Demo Checkout' },
          ]}
        />
        <EmptyState
          icon={<ShoppingBag size={28} />}
          title="Add sample products before demo checkout"
          description="Your cart is currently empty. Add masalas, whole spices, or pickles to preview the demo checkout flow."
          actions={
            <Button to="/shop">Browse Products</Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="container section">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Cart', to: '/cart' },
          { label: 'Demo Checkout' },
        ]}
      />

      <h1 className={styles.title}>Demo Checkout</h1>

      <InlineMessage
        tone="warning"
        title="Demonstration Only — No Real Order or Payment"
        className={styles.notice}
      >
        This checkout is a static front-end prototype. Do not enter real payment details or sensitive information. Submitting this form creates a local sample preview only and sends nothing to a server.
      </InlineMessage>

      <div className={styles.layout}>
        <form className={styles.formCard} onSubmit={handleSubmit} noValidate>
          <h2>Sample Contact &amp; Delivery Details</h2>

          {submitAttempted && Object.keys(errors).length > 0 && (
            <InlineMessage tone="error" title="Please check highlighted fields">
              Complete all required sample delivery fields before previewing the demo confirmation.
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
            label="Phone Number (Optional)"
            helperText="Optional 10-digit sample contact number"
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

          <div className={styles.noPaymentBox}>
            <strong>No Payment Fields:</strong> Per Version 1 static requirements, card, UPI, wallet, and COD collection are intentionally omitted.
          </div>

          <Button type="submit" size="lg" fullWidth>
            Place Demo Order
          </Button>
        </form>

        <aside className={styles.summaryCard} aria-label="Demo order summary">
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
              <span>Demo shipping estimate</span>
              <span className="tabular-nums">
                {shippingEstimate === 0 ? 'Free (Demo)' : formatINR(shippingEstimate)}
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
      </div>
    </div>
  );
}
