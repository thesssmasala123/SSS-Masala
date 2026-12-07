import type { ServerProduct, ServerVariant } from '../db/seedData.js';

const BULK_TIER_SPECS = [
  { weightKg: 1, discountPct: 0 },
  { weightKg: 2, discountPct: 5 },
  { weightKg: 3, discountPct: 5 },
  { weightKg: 4, discountPct: 6 },
  { weightKg: 5, discountPct: 8 },
  { weightKg: 6, discountPct: 8 },
  { weightKg: 7, discountPct: 10 },
  { weightKg: 8, discountPct: 10 },
  { weightKg: 9, discountPct: 11 },
  { weightKg: 10, discountPct: 12 },
] as const;

function parseWeightGrams(label: string): number | null {
  const match = label.match(/(\d+(?:\.\d+)?)\s*(kg|g|l|ml)/i);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  const unit = match[2].toLowerCase();
  return unit === 'kg' || unit === 'l' ? numeric * 1000 : numeric;
}

/**
 * Generates server-verified wholesale Bulk Order variants matching frontend `getBulkVariantsForProduct`.
 */
export function getServerBulkVariantsForProduct(product: ServerProduct): ServerVariant[] {
  const retailVariants =
    product.variants && product.variants.length > 0
      ? product.variants
      : [{ label: product.packSize, price: product.price, mrp: product.mrp }];

  let refGrams = 0;
  let refPrice = product.price;
  for (const variant of retailVariants) {
    const grams = parseWeightGrams(variant.label);
    if (grams && grams >= refGrams) {
      refGrams = grams;
      refPrice = variant.price;
    }
  }

  if (refGrams <= 0) {
    return [];
  }

  const pricePerKg = (refPrice / refGrams) * 1000;
  const existingLabels = new Set(retailVariants.map((v) => v.label.trim().toLowerCase()));

  return BULK_TIER_SPECS.map((tier) => {
    const label = `${tier.weightKg} kg Bulk`;
    const mrp = Math.round(pricePerKg * tier.weightKg);
    const price = Math.round(mrp * (1 - tier.discountPct / 100));
    return { label, price, mrp };
  }).filter((tier) => !existingLabels.has(tier.label.toLowerCase()));
}

/**
 * Resolves either a standard retail variant or a generated bulk pack variant cleanly.
 */
export function resolveProductOrderVariant(
  product: ServerProduct,
  requestedLabel: string,
): { variantLabel: string; unitPrice: number } {
  const retailMatch = product.variants?.find((v) => v.label === requestedLabel);
  if (retailMatch) {
    return { variantLabel: retailMatch.label, unitPrice: retailMatch.price };
  }

  const bulkMatch = getServerBulkVariantsForProduct(product).find(
    (v) => v.label === requestedLabel,
  );
  if (bulkMatch) {
    return { variantLabel: bulkMatch.label, unitPrice: bulkMatch.price };
  }

  return { variantLabel: product.packSize, unitPrice: product.price };
}
