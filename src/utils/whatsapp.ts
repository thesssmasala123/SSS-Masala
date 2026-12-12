import type { CartItem, OrderRecord } from '../types/store';
import { formatINR } from './formatCurrency';

/**
 * Normalize a store phone number (e.g. "+91 70753 27173") into digits suitable for wa.me links.
 * Defaults 10-digit domestic numbers to India (+91).
 */
export function normalizeWhatsAppNumber(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeWhatsAppNumber(phone);
  const encoded = encodeURIComponent(message);
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildGeneralEnquiryMessage(brandName: string): string {
  return `Hello ${brandName}! I would like to enquire about your spice powders, masalas, batters, and homemade pickles.`;
}

export function buildProductOrderMessage(params: {
  brandName: string;
  productName: string;
  packLabel: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}): string {
  return [
    `Hello ${params.brandName}! I would like to order:`,
    `• Product: ${params.productName}`,
    `• Pack Size: ${params.packLabel}`,
    `• Quantity: ${params.quantity} (${formatINR(params.unitPrice)} each)`,
    `• Estimated Amount: ${formatINR(params.totalPrice)}`,
    'Please share availability and delivery confirmation.',
  ].join('\n');
}

export function buildCartOrderMessage(params: {
  brandName: string;
  items: CartItem[];
  subtotal: number;
  shippingEstimate?: number;
  totalEstimate?: number;
}): string {
  const lines = params.items.map(
    (item) =>
      `• ${item.name} (${item.variantLabel}) × ${item.quantity} = ${formatINR(
        item.unitPrice * item.quantity,
      )}`,
  );

  const summary = [
    `Hello ${params.brandName}! I would like to place a cart order:`,
    ...lines,
    `Subtotal: ${formatINR(params.subtotal)}`,
  ];

  if (typeof params.shippingEstimate === 'number' && typeof params.totalEstimate === 'number') {
    summary.push(
      `Shipping estimate: ${
        params.shippingEstimate === 0 ? 'Free' : formatINR(params.shippingEstimate)
      }`,
    );
    summary.push(`Estimated Total: ${formatINR(params.totalEstimate)}`);
  }

  summary.push('Please confirm Cash on Delivery / dispatch details.');
  return summary.join('\n');
}

export function buildOrderConfirmationMessage(params: {
  brandName: string;
  order: OrderRecord;
}): string {
  const { order, brandName } = params;
  const paymentLabel =
    order.paymentMethod === 'enquiry' ? 'Order Enquiry' : 'Cash on Delivery';

  const lines = order.items.map(
    (item) =>
      `• ${item.name} (${item.variantLabel}) × ${item.quantity} = ${formatINR(
        item.unitPrice * item.quantity,
      )}`,
  );

  return [
    `Hello ${brandName}! I have placed an order on your website.`,
    `Order Ref: ${order.referenceId}`,
    `Customer: ${order.customer.fullName}`,
    `Payment Mode: ${paymentLabel}`,
    `Delivery Address: ${order.customer.address}, ${order.customer.city}, ${order.customer.state} - ${order.customer.postalCode}`,
    'Items:',
    ...lines,
    `Estimated Total: ${formatINR(order.totalEstimate)}`,
    'Please confirm dispatch timeline. Thank you!',
  ].join('\n');
}
