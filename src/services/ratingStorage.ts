export interface ProductRatingEntry {
  id: string;
  rating: 1 | 2 | 3 | 4 | 5;
  reviewerName: string;
  comment: string;
  createdAt: string;
}

export interface ProductRatingStats {
  average: number;
  total: number;
  counts: Record<1 | 2 | 3 | 4 | 5, number>;
}

const RATINGS_STORAGE_KEY = 'sss_masala_product_ratings_v1';

function isValidRatingEntry(item: unknown): item is ProductRatingEntry {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  const rating = candidate.rating;
  return (
    typeof candidate.id === 'string' &&
    typeof rating === 'number' &&
    Number.isInteger(rating) &&
    rating >= 1 &&
    rating <= 5 &&
    typeof candidate.reviewerName === 'string' &&
    typeof candidate.comment === 'string' &&
    typeof candidate.createdAt === 'string'
  );
}

function readAllRatings(): Record<string, ProductRatingEntry[]> {
  try {
    const raw = window.localStorage.getItem(RATINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: Record<string, ProductRatingEntry[]> = {};
    for (const [productId, list] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(list)) {
        clean[productId] = list.filter(isValidRatingEntry);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function loadProductRatings(productId: string): ProductRatingEntry[] {
  const all = readAllRatings();
  return all[productId] ?? [];
}

export function saveProductRating(
  productId: string,
  input: { rating: 1 | 2 | 3 | 4 | 5; reviewerName?: string; comment?: string },
): ProductRatingEntry[] {
  const all = readAllRatings();
  const current = all[productId] ?? [];
  const nextEntry: ProductRatingEntry = {
    id: `rate-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    rating: input.rating,
    reviewerName: input.reviewerName?.trim() || 'Customer',
    comment: input.comment?.trim() || '',
    createdAt: new Date().toISOString(),
  };
  const updated = [nextEntry, ...current];
  all[productId] = updated;
  try {
    window.localStorage.setItem(RATINGS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage errors
  }
  return updated;
}

export function computeRatingStats(entries: ProductRatingEntry[]): ProductRatingStats {
  const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  for (const entry of entries) {
    counts[entry.rating] += 1;
    sum += entry.rating;
  }
  const total = entries.length;
  const average = total > 0 ? Number((sum / total).toFixed(1)) : 0;
  return { average, total, counts };
}
