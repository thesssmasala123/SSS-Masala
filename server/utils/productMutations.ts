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
  gallery?: unknown;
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
 * Normalizes product stock status into a supported enum value.
 */
export function normalizeStockStatus(
  raw: unknown,
): 'sample_in_stock' | 'sample_limited' | 'out_of_stock' {
  if (raw === 'sample_limited') return 'sample_limited';
  if (raw === 'out_of_stock') return 'out_of_stock';
  return 'sample_in_stock';
}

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
    if (!categoryMap.has(categorySlug) && !VALID_CATEGORY_SLUGS.has(categorySlug)) {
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
    const cleanedGallery = Array.isArray(payload.gallery)
      ? Array.from(
          new Set(
            payload.gallery
              .map((item) => (typeof item === 'string' ? item.trim() : ''))
              .filter(Boolean),
          ),
        ).slice(0, 12)
      : [];
    const resolvedImage =
      typeof payload.image === 'string' && payload.image.trim()
        ? payload.image.trim()
        : cleanedGallery[0] ?? DEFAULT_CAT_IMAGE[categorySlug] ?? '/images/products/mirchi-powder.jpg';
    const finalGallery =
      cleanedGallery.length > 0
        ? [resolvedImage, ...cleanedGallery.filter((src) => src !== resolvedImage)].slice(0, 12)
        : [resolvedImage];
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
          : `Freshly prepared ${name} by THE SSS MASALA & KIRANA.`,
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
      gallery: finalGallery,
      featured: Boolean(payload.featured),
      bestSeller: Boolean(payload.bestSeller),
      stockStatus: normalizeStockStatus(payload.stockStatus),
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

/**
 * Validates and applies partial or full product edits (`name`, `categorySlug`, `price`, `mrp`,
 * `packSize`, `description`, `ingredients`, `storage`, `tags`, `image`, `featured`, `bestSeller`,
 * `variants`) onto an existing `ServerProduct`.
 */
export function applyServerProductUpdates(
  product: ServerProduct,
  rawUpdates: unknown,
  categories: ServerCategory[],
): { product?: ServerProduct; unsetFields: string[]; error?: string } {
  if (!rawUpdates || typeof rawUpdates !== 'object') {
    return { unsetFields: [], error: 'Update payload must be a JSON object.' };
  }

  const payload = rawUpdates as IncomingProductPayload;
  const categoryMap = new Map(categories.map((c) => [c.slug, c]));
  const unsetFields: string[] = [];

  const next: ServerProduct = { ...product };

  if (payload.name !== undefined) {
    const name = typeof payload.name === 'string' ? payload.name.trim() : '';
    if (!name) {
      return { unsetFields: [], error: 'Product name cannot be empty.' };
    }
    next.name = name;
  }

  if (payload.categorySlug !== undefined) {
    const categorySlug =
      typeof payload.categorySlug === 'string' ? payload.categorySlug.trim().toLowerCase() : '';
    if (!categoryMap.has(categorySlug) && !VALID_CATEGORY_SLUGS.has(categorySlug)) {
      return { unsetFields: [], error: `Invalid categorySlug "${categorySlug}".` };
    }
    next.categorySlug = categorySlug;
    next.category = categoryMap.get(categorySlug)?.name ?? next.category;
  }

  if (payload.subcategory !== undefined) {
    const sub = typeof payload.subcategory === 'string' ? payload.subcategory.trim() : '';
    if (sub) {
      next.subcategory = sub;
    } else {
      delete next.subcategory;
      unsetFields.push('subcategory');
    }
  }

  if (payload.description !== undefined) {
    const desc = typeof payload.description === 'string' ? payload.description.trim() : '';
    if (!desc) {
      return { unsetFields: [], error: 'Product description cannot be empty.' };
    }
    next.description = desc;
  }

  if (payload.ingredients !== undefined) {
    const parsedIngredients = Array.isArray(payload.ingredients)
      ? payload.ingredients.map((item) => String(item).trim()).filter(Boolean)
      : typeof payload.ingredients === 'string'
        ? payload.ingredients
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
        : [];
    if (parsedIngredients.length === 0) {
      return { unsetFields: [], error: 'Provide at least one ingredient.' };
    }
    next.ingredients = parsedIngredients;
  }

  if (payload.allergenNote !== undefined) {
    const note = typeof payload.allergenNote === 'string' ? payload.allergenNote.trim() : '';
    if (note) {
      next.allergenNote = note;
    } else {
      delete next.allergenNote;
      unsetFields.push('allergenNote');
    }
  }

  if (payload.storage !== undefined) {
    const storage = typeof payload.storage === 'string' ? payload.storage.trim() : '';
    if (storage) {
      next.storage = storage;
    }
  }

  if (payload.tags !== undefined) {
    const parsedTags = Array.isArray(payload.tags)
      ? payload.tags.map((item) => String(item).trim()).filter(Boolean)
      : typeof payload.tags === 'string'
        ? payload.tags
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
        : [];
    next.tags = parsedTags;
  }

  if (payload.gallery !== undefined) {
    const cleanedGallery = Array.isArray(payload.gallery)
      ? Array.from(
          new Set(
            payload.gallery
              .map((item) => (typeof item === 'string' ? item.trim() : ''))
              .filter(Boolean),
          ),
        ).slice(0, 12)
      : [];
    if (cleanedGallery.length === 0) {
      return { unsetFields: [], error: 'Product must have at least one valid image.' };
    }
    const preferredPrimary =
      typeof payload.image === 'string' && payload.image.trim()
        ? payload.image.trim()
        : cleanedGallery[0];
    next.gallery = [
      preferredPrimary,
      ...cleanedGallery.filter((src) => src !== preferredPrimary),
    ].slice(0, 12);
    next.image = next.gallery[0];
  } else if (payload.image !== undefined) {
    const image = typeof payload.image === 'string' ? payload.image.trim() : '';
    if (!image) {
      return { unsetFields: [], error: 'Product image URL cannot be empty.' };
    }
    next.image = image;
    const restGallery = (product.gallery ?? []).filter((src) => src && src !== product.image);
    next.gallery = [image, ...restGallery.filter((src) => src !== image)];
  }

  if (payload.featured !== undefined) {
    next.featured = Boolean(payload.featured);
  }

  if (payload.bestSeller !== undefined) {
    next.bestSeller = Boolean(payload.bestSeller);
  }

  if (payload.stockStatus !== undefined) {
    next.stockStatus = normalizeStockStatus(payload.stockStatus);
  }

  if (payload.variants !== undefined) {
    const { variants, errors } = normalizeVariants(payload.variants);
    if (errors.length > 0) {
      return { unsetFields: [], error: errors.join(' ') };
    }
    if (variants.length === 0) {
      return { unsetFields: [], error: 'Provide at least one valid pack variant.' };
    }
    const primary = variants[0];
    next.variants = variants;
    next.packSize = primary.label;
    next.price = primary.price;
    if (primary.mrp && primary.mrp > primary.price) {
      next.mrp = primary.mrp;
    } else {
      delete next.mrp;
      unsetFields.push('mrp');
    }
  } else if (
    payload.price !== undefined ||
    payload.mrp !== undefined ||
    payload.packSize !== undefined
  ) {
    const nextPrice =
      payload.price !== undefined ? Number(payload.price) : Number(next.price);
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      return { unsetFields: [], error: 'Product price must be a positive number.' };
    }
    const roundedPrice = Math.round(nextPrice);
    const nextPackSize =
      payload.packSize !== undefined
        ? typeof payload.packSize === 'string' && payload.packSize.trim()
          ? payload.packSize.trim()
          : next.packSize
        : next.packSize;

    let nextMrp: number | undefined = next.mrp;
    if (payload.mrp !== undefined) {
      if (payload.mrp === null || payload.mrp === '') {
        nextMrp = undefined;
      } else {
        const candidateMrp = Number(payload.mrp);
        if (!Number.isFinite(candidateMrp) || candidateMrp < roundedPrice) {
          return { unsetFields: [], error: 'MRP must be greater than or equal to price.' };
        }
        nextMrp = candidateMrp > roundedPrice ? Math.round(candidateMrp) : undefined;
      }
    } else if (nextMrp !== undefined && nextMrp < roundedPrice) {
      nextMrp = undefined;
    }

    next.price = roundedPrice;
    next.packSize = nextPackSize;
    if (nextMrp !== undefined && nextMrp > roundedPrice) {
      next.mrp = nextMrp;
    } else {
      delete next.mrp;
      unsetFields.push('mrp');
    }

    const baseVariants =
      next.variants && next.variants.length > 0
        ? [...next.variants]
        : [{ label: nextPackSize, price: roundedPrice, ...(nextMrp ? { mrp: nextMrp } : {}) }];
    baseVariants[0] =
      nextMrp && nextMrp > roundedPrice
        ? { label: nextPackSize, price: roundedPrice, mrp: nextMrp }
        : { label: nextPackSize, price: roundedPrice };
    next.variants = baseVariants;
  }

  return { product: next, unsetFields };
}
