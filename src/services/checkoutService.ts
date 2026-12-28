import type {
  CartItem,
  CheckoutFormData,
  OrderRecord,
  PaymentMethod,
} from '../types/store';

const LAST_ORDER_KEY = 'sss_masala_last_order_v1';

interface ApiOrderResponse {
  order?: OrderRecord;
  error?: string;
}

export async function submitOrderToApi(
  customer: CheckoutFormData,
  items: CartItem[],
  paymentMethod: PaymentMethod,
): Promise<OrderRecord> {
  const response = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      customer,
      paymentMethod,
      items: items.map((item) => ({
        productId: item.productId,
        variantLabel: item.variantLabel,
        quantity: item.quantity,
      })),
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as ApiOrderResponse;
  if (response.status === 401) {
    throw new Error(
      payload.error || 'Please sign in or create an account to place and track your order.',
    );
  }
  if (!response.ok || !payload.order) {
    throw new Error(
      payload.error || 'Could not submit order. Ensure the backend API server is running.',
    );
  }

  try {
    window.sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(payload.order));
  } catch {
    // Ignore sessionStorage restrictions
  }

  return payload.order;
}

export function getLastSavedOrder(): OrderRecord | null {
  try {
    const raw = window.sessionStorage.getItem(LAST_ORDER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OrderRecord;
    if (!parsed || typeof parsed.referenceId !== 'string' || !Array.isArray(parsed.items)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface ApiContactResponse {
  referenceId?: string;
  persistedToDb?: boolean;
  error?: string;
}

export async function submitContactToApi(data: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<{ referenceId: string; persistedToDb: boolean }> {
  const response = await fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  const payload = (await response.json().catch(() => ({}))) as ApiContactResponse;
  if (!response.ok || !payload.referenceId) {
    throw new Error(
      payload.error || 'Could not send enquiry. Ensure the backend API server is running.',
    );
  }

  return {
    referenceId: payload.referenceId,
    persistedToDb: Boolean(payload.persistedToDb),
  };
}
