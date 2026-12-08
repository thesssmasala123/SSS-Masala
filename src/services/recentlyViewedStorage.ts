const RECENTLY_VIEWED_STORAGE_KEY = 'sss_masala_recently_viewed_v1';
const MAX_RECENTLY_VIEWED = 12;

export function loadRecentlyViewedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENTLY_VIEWED_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.length > 0);
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(productId: string): string[] {
  const existing = loadRecentlyViewedIds();
  const next = [productId, ...existing.filter((id) => id !== productId)].slice(
    0,
    MAX_RECENTLY_VIEWED,
  );
  try {
    window.localStorage.setItem(RECENTLY_VIEWED_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function clearRecentlyViewed(): void {
  try {
    window.localStorage.removeItem(RECENTLY_VIEWED_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
