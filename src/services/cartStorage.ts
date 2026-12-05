import type { CartItem } from '../types/store';

const CART_STORAGE_KEY = 'sss_masala_demo_cart_v1';

export function loadCartFromStorage(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as CartItem).productId === 'string' &&
        typeof (item as CartItem).slug === 'string' &&
        typeof (item as CartItem).name === 'string' &&
        typeof (item as CartItem).variantLabel === 'string' &&
        typeof (item as CartItem).unitPrice === 'number' &&
        Number.isFinite((item as CartItem).unitPrice) &&
        typeof (item as CartItem).quantity === 'number' &&
        (item as CartItem).quantity >= 1,
    );
  } catch {
    return [];
  }
}

export function saveCartToStorage(items: CartItem[]): void {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function clearCartStorage(): void {
  try {
    window.localStorage.removeItem(CART_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
