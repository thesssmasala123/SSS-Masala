import type { CartItem, CheckoutFormData, DemoOrder } from '../types/store';
import { sanitizeText } from '../utils/validators';

const LAST_DEMO_ORDER_KEY = 'sss_masala_last_demo_order_v1';

export function createDemoOrder(
  customer: CheckoutFormData,
  items: CartItem[],
  subtotal: number,
  shippingEstimate: number,
): DemoOrder {
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate(),
  ).padStart(2, '0')}`;

  const order: DemoOrder = {
    referenceId: `DEMO-SSS-${datePart}-${randomSuffix}`,
    createdAt: now.toISOString(),
    customer: {
      fullName: sanitizeText(customer.fullName, 100),
      email: sanitizeText(customer.email, 120),
      phone: sanitizeText(customer.phone, 20),
      address: sanitizeText(customer.address, 200),
      city: sanitizeText(customer.city, 80),
      state: sanitizeText(customer.state, 80),
      postalCode: sanitizeText(customer.postalCode, 10),
    },
    items: items.map((item) => ({ ...item })),
    subtotal,
    shippingEstimate,
    totalEstimate: subtotal + shippingEstimate,
    isDemoOrder: true,
  };

  try {
    window.sessionStorage.setItem(LAST_DEMO_ORDER_KEY, JSON.stringify(order));
  } catch {
    // Ignore sessionStorage restrictions
  }

  return order;
}

export function getLastDemoOrder(): DemoOrder | null {
  try {
    const raw = window.sessionStorage.getItem(LAST_DEMO_ORDER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DemoOrder;
    if (!parsed || parsed.isDemoOrder !== true || !Array.isArray(parsed.items)) return null;
    return parsed;
  } catch {
    return null;
  }
}
