import type { ServerCategory, ServerProduct, ServerVariant } from '../db/seedData.js';

export interface IncomingProductPayload {
  name?: unknown;
  categorySlug?: unknown;
  subcategory?: unknown;
  description?: unknown;
  ingredients?: unknown;
  allergenNote?: unknown;
  packSize?: unknown;
  price?: unknown;
  mrp?: unknown;
  variants?: unknown;
  image?: unknown;
  featured?: unknown;
  bestSeller?: unknown;
  stockStatus?: unknown;
  storage?: unknown;
  tags?: unknown;
}

const VALID_CATEGORY_SLUGS = new Set([
  'spice-powders',
  'masalas',
  'batters-pastes',
  'pickles',
]);

const DEFAULT_CAT_IMAGE: Record<string, string> = {
  'spice-powders': '/images/products/mirchi-powder.jpg',
  masalas: '/images/products/biryani-masala.jpg',
  'batters-pastes': '/images/products/dosa-batter.jpg',
  pickles: '/images/products/mango-pickle.jpg',
};

/**
 * Validates and normalizes an incoming array of product variants.
 */
export function normalizeVariants(raw: unknown): {
  variants: ServerVariant[];
  errors: string[];
} {
  if (!Array.isArray(raw)) {
    return { variants: [], errors: [] };
  }

  const variants: ServerVariant[] = [];
  const errors: string[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      errors.push('Variant entry must be an object.');
      continue;
    }
    const candidate = item as { label?: unknown; price?: unknown; mrp?: unknown };
    const label = typeof candidate.label === 'string' ? candidate.label.trim() : '';
    const price = Number(candidate.price);
    const mrp =
      candidate.mrp !== undefined && candidate.mrp !== null && candidate.mrp !== ''
        ? Number(candidate.mrp)
        : undefined;

    if (!label) {
      errors.push('Variant pack label cannot be empty.');
      continue;
    }
    if (!Number.isFinite(price) || price <= 0) {
      errors.push(`Variant "${label}" requires a valid positive price.`);
      continue;
    }
    if (mrp !== undefined && (!Number.isFinite(mrp) || mrp < price)) {
      errors.push(`Variant "${label}" MRP must be greater than or equal to price.`);
      continue;
    }

    variants.push(
      mrp !== undefined && mrp > price
        ? { label, price: Math.round(price), mrp: Math.round(mrp) }
        : { label, price: Math.round(price) },
    );
  }

  return { variants, errors };
}

function makeUniqueSlug(name: string, takenSlugs: Set<string>): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'custom-product';

  let candidate = base;
  let counter = 2;
  while (takenSlugs.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  takenSlugs.add(candidate);
  return candidate;
}

function makeUniqueId(takenIds: Set<string>, prefix = 'SHOP'): string {
  let num = 1;
  while (true) {
    const candidate = `${prefix}-${String(num).padStart(3, '0')}`;
    if (!takenIds.has(candidate)) {
      takenIds.add(candidate);
      return candidate;
    }
    num += 1;
  }
}

/**
 * Validates and constructs complete `ServerProduct` documents from bulk upload payloads.
 */
export function buildBulkServerProducts(
  rawItems: unknown,
  categories: ServerCategory[],
  existingProducts: ServerProduct[],
): { products: ServerProduct[]; errors: string[] } {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { products: [], errors: ['Request must include at least one product item.'] };
  }
  if (rawItems.length > 200) {
    return { products: [], errors: ['Maximum 200 products allowed per bulk upload batch.'] };
  }

  const takenSlugs = new Set(existingProducts.map((p) => p.slug));
  const takenIds = new Set(existingProducts.map((p) => p.id));
  const categoryMap = new Map(categories.map((c) => [c.slug, c]));

  const products: ServerProduct[] = [];
  const errors: string[] = [];

  rawItems.forEach((rawItem, idx) => {
    const rowLabel = `Item #${idx + 1}`;
    if (!rawItem || typeof rawItem !== 'object') {
      errors.push(`${rowLabel}: Invalid product payload.`);
      return;
    }

    const payload = rawItem as IncomingProductPayload;
    const name = typeof payload.name === 'string' ? payload.name.trim() : '';
    const categorySlug =
      typeof payload.categorySlug === 'string' ? payload.categorySlug.trim().toLowerCase() : '';
    const packSize = typeof payload.packSize === 'string' ? payload.packSize.trim() : '250 g';
    const rawPrice = Number(payload.price);
    const rawMrp =
      payload.mrp !== undefined && payload.mrp !== null && payload.mrp !== ''
        ? Number(payload.mrp)
        : undefined;

    if (!name) {
      errors.push(`${rowLabel}: Product name is required.`);
      return;
    }
    if (!VALID_CATEGORY_SLUGS.has(categorySlug)) {
      errors.push(`${rowLabel} ("${name}"): Invalid categorySlug "${categorySlug}".`);
      return;
    }

    const { variants, errors: variantErrors } = normalizeVariants(payload.variants);
    if (variantErrors.length > 0) {
      errors.push(`${rowLabel} ("${name}"): ${variantErrors.join('; ')}`);
      return;
    }

    const effectivePrice =
      Number.isFinite(rawPrice) && rawPrice > 0 ? Math.round(rawPrice) : variants[0]?.price ?? NaN;
    if (!Number.isFinite(effectivePrice) || effectivePrice <= 0) {
      errors.push(`${rowLabel} ("${name}"): Valid positive price is required.`);
      return;
    }

    if (rawMrp !== undefined && (!Number.isFinite(rawMrp) || rawMrp < effectivePrice)) {
      errors.push(`${rowLabel} ("${name}"): MRP must be greater than or equal to price.`);
      return;
    }

    const finalVariants: ServerVariant[] =
      variants.length > 0
        ? variants
        : [
            rawMrp && rawMrp > effectivePrice
              ? { label: packSize || '250 g', price: effectivePrice, mrp: Math.round(rawMrp) }
              : { label: packSize || '250 g', price: effectivePrice },
          ];

    const categoryInfo = categoryMap.get(categorySlug);
    const resolvedImage =
      typeof payload.image === 'string' && payload.image.trim()
        ? payload.image.trim()
        : DEFAULT_CAT_IMAGE[categorySlug] ?? '/images/products/mirchi-powder.jpg';
    const ingredients = Array.isArray(payload.ingredients)
      ? payload.ingredients.map((i) => String(i).trim()).filter(Boolean)
      : ['Selected spices & kitchen-grade ingredients'];
    const slug = makeUniqueSlug(name, takenSlugs);

    products.push({
      id: makeUniqueId(takenIds),
      slug,
      name,
      category: categoryInfo?.name ?? 'Spice Powders',
      categorySlug,
      subcategory:
        typeof payload.subcategory === 'string' && payload.subcategory.trim()
          ? payload.subcategory.trim()
          : categoryInfo?.subcategories[0],
      description:
        typeof payload.description === 'string' && payload.description.trim()
          ? payload.description.trim()
          : `Freshly prepared ${name} by SSS Masala & Pickles.`,
      ingredients: ingredients.length > 0 ? ingredients : ['Selected natural spices'],
      ...(typeof payload.allergenNote === 'string' && payload.allergenNote.trim()
        ? { allergenNote: payload.allergenNote.trim() }
        : {}),
      price: finalVariants[0].price,
      ...(finalVariants[0].mrp && finalVariants[0].mrp > finalVariants[0].price
        ? { mrp: finalVariants[0].mrp }
        : {}),
      packSize: finalVariants[0].label,
      variants: finalVariants,
      image: resolvedImage,
      gallery: [resolvedImage],
      featured: Boolean(payload.featured),
      bestSeller: Boolean(payload.bestSeller),
      stockStatus: payload.stockStatus === 'sample_limited' ? 'sample_limited' : 'sample_in_stock',
      storage:
        typeof payload.storage === 'string' && payload.storage.trim()
          ? payload.storage.trim()
          : 'Store in a cool, airtight container away from moisture.',
      tags: Array.isArray(payload.tags) && payload.tags.length > 0
        ? payload.tags.map((t) => String(t).trim()).filter(Boolean)
        : [categorySlug, slug],
    });
  });

  return { products, errors };
}

/**
 * Applies `variants` onto an existing `ServerProduct` using `append` (merge by pack label) or `replace`.
 */
export function mergeServerProductVariants(
  product: ServerProduct,
  nextVariants: ServerVariant[],
  mode: 'append' | 'replace',
): ServerProduct {
  let merged: ServerVariant[];
  if (mode === 'replace') {
    merged = nextVariants;
  } else {
    const byLabel = new Map<string, ServerVariant>();
    const existing =
      product.variants && product.variants.length > 0
        ? product.variants
        : [{ label: product.packSize, price: product.price, mrp: product.mrp }];
    for (const v of existing) {
      byLabel.set(v.label.toLowerCase(), v);
    }
    for (const v of nextVariants) {
      byLabel.set(v.label.toLowerCase(), v);
    }
    merged = Array.from(byLabel.values());
  }

  const primary = merged[0];
  return {
    ...product,
    packSize: primary.label,
    price: primary.price,
    ...(primary.mrp && primary.mrp > primary.price ? { mrp: primary.mrp } : { mrp: undefined }),
    variants: merged,
  };
}
