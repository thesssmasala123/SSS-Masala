const WISHLIST_STORAGE_KEY = 'sss_masala_demo_wishlist_v1';

export function loadWishlistFromStorage(): string[] {
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.length > 0);
  } catch {
    return [];
  }
}

export function saveWishlistToStorage(productIds: string[]): void {
  try {
    window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(productIds));
  } catch {
    // Ignore storage errors
  }
}
