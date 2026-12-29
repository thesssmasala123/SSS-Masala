import type {
  CategoryInfo,
  CategorySlug,
  Product,
  ProductVariant,
  StockStatus,
} from '../types/store';

export interface CreateProductInput {
  name: string;
  categorySlug: CategorySlug;
  subcategory?: string;
  description?: string;
  ingredients?: string[];
  allergenNote?: string;
  packSize: string;
  price: number;
  mrp?: number;
  variants?: ProductVariant[];
  image?: string;
  gallery?: string[];
  featured?: boolean;
  bestSeller?: boolean;
  stockStatus?: StockStatus;
  storage?: string;
  tags?: string[];
}

export interface BulkCsvParseRow {
  rowNumber: number;
  input: CreateProductInput | null;
  errors: string[];
  rawName: string;
  rawCategory: string;
}

export const CATEGORY_DEFAULT_IMAGE: Record<CategorySlug, string> = {
  'spice-powders': '/images/products/mirchi-powder.jpg',
  masalas: '/images/products/biryani-masala.jpg',
  'batters-pastes': '/images/products/dosa-batter.jpg',
  pickles: '/images/products/mango-pickle.jpg',
};

export const STORE_IMAGE_PRESETS: Array<{ label: string; path: string }> = [
  { label: 'Chilli Powder', path: '/images/products/mirchi-powder.jpg' },
  { label: 'Coriander Powder', path: '/images/products/coriander-powder.jpg' },
  { label: 'Turmeric Powder', path: '/images/products/turmeric-powder.jpg' },
  { label: 'Coconut Powder', path: '/images/products/coconut-powder.jpg' },
  { label: 'Rasam Powder', path: '/images/products/rasam-powder.jpg' },
  { label: 'Sambar Powder', path: '/images/products/sambar-powder.jpg' },
  { label: 'Biryani Masala', path: '/images/products/biryani-masala.jpg' },
  { label: 'Tamarind Leaves Powder', path: '/images/products/tamarind-leaves-powder.jpg' },
  { label: 'Groundnut Seeds Powder', path: '/images/products/groundnut-seeds-powder.jpg' },
  { label: 'Pappula (Talimpu) Powder', path: '/images/products/pappula-talimpu-powder.jpg' },
  { label: 'Ginger & Garlic Paste', path: '/images/products/ginger-garlic-paste.jpg' },
  { label: 'Dosa Batter', path: '/images/products/dosa-batter.jpg' },
  { label: 'Idli Batter', path: '/images/products/idli-batter.jpg' },
  { label: 'Mango Pickle', path: '/images/products/mango-pickle.jpg' },
  { label: 'Tomato Pickle', path: '/images/products/tomato-pickle.jpg' },
  { label: 'Lemon Pickle', path: '/images/products/lemon-pickle.jpg' },
  { label: 'Chicken Pickle', path: '/images/products/chicken-pickle.jpg' },
];

/**
 * Generates a unique kebab-case slug not present in `takenSlugs`.
 */
export function makeUniqueSlug(name: string, takenSlugs: Set<string>): string {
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

/**
 * Generates a unique sequential product ID (e.g. `CUSTOM-001`) not present in `takenIds`.
 */
export function makeUniqueProductId(takenIds: Set<string>, prefix = 'SHOP'): string {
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
 * Parses variant notation such as:
 * `250 g:150:175 | 500 g:285:320 | 1 kg:540`
 * Accepts `|`, `;`, or newlines between variants and `:` or `=` between fields.
 */
export function parseVariantString(raw: string): {
  variants: ProductVariant[];
  errors: string[];
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { variants: [], errors: [] };
  }

  const segments = trimmed
    .split(/[|;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const variants: ProductVariant[] = [];
  const errors: string[] = [];

  for (const segment of segments) {
    const parts = segment.split(/[:=]/).map((p) => p.trim());
    if (parts.length < 2) {
      errors.push(`Invalid variant "${segment}" — expected "Pack:Price" (e.g. "250 g:150").`);
      continue;
    }
    const label = parts[0];
    const price = Number(parts[1]);
    const mrp = parts[2] !== undefined && parts[2] !== '' ? Number(parts[2]) : undefined;

    if (!label) {
      errors.push(`Missing pack size label in "${segment}".`);
      continue;
    }
    if (!Number.isFinite(price) || price <= 0) {
      errors.push(`Variant "${label}" requires a valid positive price.`);
      continue;
    }
    if (mrp !== undefined && (!Number.isFinite(mrp) || mrp < price)) {
      errors.push(`Variant "${label}" MRP must be greater than or equal to selling price.`);
      continue;
    }

    variants.push(
      mrp !== undefined ? { label, price: Math.round(price), mrp: Math.round(mrp) } : { label, price: Math.round(price) },
    );
  }

  return { variants, errors };
}

/**
 * Formats an array of ProductVariants back into compact pipe notation.
 */
export function formatVariantString(variants?: ProductVariant[]): string {
  if (!variants || variants.length === 0) return '';
  return variants
    .map((v) => (v.mrp && v.mrp > v.price ? `${v.label}:${v.price}:${v.mrp}` : `${v.label}:${v.price}`))
    .join(' | ');
}

/**
 * Normalizes and builds full `Product` records from validated inputs without colliding on IDs or slugs.
 */
export function buildProductsFromInputs(
  inputs: CreateProductInput[],
  categories: CategoryInfo[],
  existingProducts: Product[],
): Product[] {
  const takenSlugs = new Set(existingProducts.map((p) => p.slug));
  const takenIds = new Set(existingProducts.map((p) => p.id));
  const catMap = new Map(categories.map((c) => [c.slug, c]));

  return inputs.map((input) => {
    const categoryInfo = catMap.get(input.categorySlug);
    const cleanedVariants = (input.variants ?? [])
      .filter((v) => v.label.trim() && Number.isFinite(v.price) && v.price > 0)
      .map((v) => ({
        label: v.label.trim(),
        price: Math.round(v.price),
        ...(v.mrp && v.mrp > v.price ? { mrp: Math.round(v.mrp) } : {}),
      }));

    const primaryPack = input.packSize.trim() || cleanedVariants[0]?.label || '250 g';
    const basePrice =
      Number.isFinite(input.price) && input.price > 0
        ? Math.round(input.price)
        : cleanedVariants[0]?.price ?? 100;
    const baseMrp =
      input.mrp && Number.isFinite(input.mrp) && input.mrp > basePrice
        ? Math.round(input.mrp)
        : cleanedVariants[0]?.mrp;

    // Ensure the primary pack size also exists in variants when multiple variants are supplied
    const finalVariants: ProductVariant[] =
      cleanedVariants.length > 0
        ? cleanedVariants
        : [
            baseMrp
              ? { label: primaryPack, price: basePrice, mrp: baseMrp }
              : { label: primaryPack, price: basePrice },
          ];

    const cleanedGallery = Array.isArray(input.gallery)
      ? Array.from(new Set(input.gallery.map((g) => g.trim()).filter(Boolean))).slice(0, 12)
      : [];
    const resolvedImage =
      input.image?.trim() ||
      cleanedGallery[0] ||
      CATEGORY_DEFAULT_IMAGE[input.categorySlug] ||
      '/images/products/mirchi-powder.jpg';
    const finalGallery =
      cleanedGallery.length > 0
        ? [resolvedImage, ...cleanedGallery.filter((g) => g !== resolvedImage)].slice(0, 12)
        : [resolvedImage];
    const slug = makeUniqueSlug(input.name, takenSlugs);

    return {
      id: makeUniqueProductId(takenIds),
      slug,
      name: input.name.trim(),
      category: categoryInfo?.name ?? 'Spice Powders',
      categorySlug: input.categorySlug,
      subcategory: input.subcategory?.trim() || categoryInfo?.subcategories[0],
      description:
        input.description?.trim() ||
        `Freshly packed ${input.name.trim()} from THE SSS MASALA & KIRANA.`,
      ingredients:
        input.ingredients && input.ingredients.length > 0
          ? input.ingredients
          : ['Selected spices & kitchen-grade ingredients'],
      allergenNote: input.allergenNote?.trim() || undefined,
      price: finalVariants[0].price,
      ...(finalVariants[0].mrp && finalVariants[0].mrp > finalVariants[0].price
        ? { mrp: finalVariants[0].mrp }
        : {}),
      packSize: finalVariants[0].label,
      variants: finalVariants,
      image: resolvedImage,
      gallery: finalGallery,
      featured: Boolean(input.featured),
      bestSeller: Boolean(input.bestSeller),
      stockStatus: input.stockStatus ?? 'sample_in_stock',
      storage: input.storage?.trim() || 'Store in a cool, airtight container away from moisture.',
      tags:
        input.tags && input.tags.length > 0
          ? input.tags
          : [input.categorySlug, slug],
    };
  });
}

/**
 * Merges or replaces variants cleanly onto a target product, keeping primary price/packSize synced.
 */
export function applyVariantsToProduct(
  product: Product,
  nextVariants: ProductVariant[],
  mode: 'append' | 'replace',
): Product {
  const sanitized = nextVariants
    .filter((v) => v.label.trim() && Number.isFinite(v.price) && v.price > 0)
    .map((v) => ({
      label: v.label.trim(),
      price: Math.round(v.price),
      ...(v.mrp && v.mrp > v.price ? { mrp: Math.round(v.mrp) } : {}),
    }));

  if (sanitized.length === 0) {
    return product;
  }

  let merged: ProductVariant[];
  if (mode === 'replace') {
    merged = sanitized;
  } else {
    const byLabel = new Map<string, ProductVariant>();
    for (const v of product.variants ?? [{ label: product.packSize, price: product.price, mrp: product.mrp }]) {
      byLabel.set(v.label.toLowerCase(), v);
    }
    for (const v of sanitized) {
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

function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

const VALID_CATEGORIES = new Set<CategorySlug>([
  'spice-powders',
  'masalas',
  'batters-pastes',
  'pickles',
]);

function resolveCategorySlug(raw: string, categories: CategoryInfo[]): CategorySlug | null {
  const norm = raw.trim().toLowerCase();
  if (VALID_CATEGORIES.has(norm as CategorySlug)) {
    return norm as CategorySlug;
  }
  const matched = categories.find(
    (c) => c.name.toLowerCase() === norm || c.slug.toLowerCase() === norm,
  );
  return matched ? matched.slug : null;
}

/**
 * Parses CSV bulk product import text into validated row previews.
 * Columns: name, category, packSize, price, mrp, variants, description, ingredients, image
 */
export function parseBulkCsv(
  csvText: string,
  categories: CategoryInfo[],
): BulkCsvParseRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const firstRowCols = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const hasHeader =
    firstRowCols.includes('name') ||
    firstRowCols.includes('category') ||
    firstRowCols.includes('categoryslug') ||
    firstRowCols.includes('price');

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const headerIndex = hasHeader
    ? {
        name: firstRowCols.findIndex((h) => h === 'name' || h === 'product'),
        category: firstRowCols.findIndex((h) => h === 'categoryslug' || h === 'category'),
        packSize: firstRowCols.findIndex((h) => h === 'packsize' || h === 'pack'),
        price: firstRowCols.findIndex((h) => h === 'price'),
        mrp: firstRowCols.findIndex((h) => h === 'mrp'),
        variants: firstRowCols.findIndex((h) => h === 'variants'),
        description: firstRowCols.findIndex((h) => h === 'description'),
        ingredients: firstRowCols.findIndex((h) => h === 'ingredients'),
        image: firstRowCols.findIndex((h) => h === 'image'),
      }
    : {
        name: 0,
        category: 1,
        packSize: 2,
        price: 3,
        mrp: 4,
        variants: 5,
        description: 6,
        ingredients: 7,
        image: 8,
      };

  return dataLines.map((line, idx) => {
    const cols = splitCsvLine(line);
    const get = (colIdx: number, fallbackIdx: number) =>
      cols[colIdx >= 0 ? colIdx : fallbackIdx] ?? '';

    const name = get(headerIndex.name, 0).trim();
    const rawCat = get(headerIndex.category, 1).trim();
    const packSize = get(headerIndex.packSize, 2).trim() || '250 g';
    const rawPrice = get(headerIndex.price, 3).trim();
    const rawMrp = get(headerIndex.mrp, 4).trim();
    const rawVariants = get(headerIndex.variants, 5).trim();
    const description = get(headerIndex.description, 6).trim();
    const rawIngredients = get(headerIndex.ingredients, 7).trim();
    const image = get(headerIndex.image, 8).trim();

    const errors: string[] = [];
    if (!name) errors.push('Product name is required.');

    const resolvedCat = resolveCategorySlug(rawCat, categories);
    if (!resolvedCat) {
      errors.push(
        `Unknown category "${rawCat || '(empty)'}" (use spice-powders, masalas, batters-pastes, or pickles).`,
      );
    }

    const parsedVariants = parseVariantString(rawVariants);
    errors.push(...parsedVariants.errors);

    const priceNum = Number(rawPrice);
    const effectivePrice =
      Number.isFinite(priceNum) && priceNum > 0
        ? Math.round(priceNum)
        : parsedVariants.variants[0]?.price ?? NaN;

    if (!Number.isFinite(effectivePrice) || effectivePrice <= 0) {
      errors.push('Base price or first variant price must be a positive number.');
    }

    const mrpNum = rawMrp ? Number(rawMrp) : undefined;
    if (mrpNum !== undefined && (!Number.isFinite(mrpNum) || mrpNum < effectivePrice)) {
      errors.push('MRP must be >= selling price.');
    }

    if (errors.length > 0 || !resolvedCat) {
      return {
        rowNumber: idx + (hasHeader ? 2 : 1),
        input: null,
        errors,
        rawName: name,
        rawCategory: rawCat,
      };
    }

    return {
      rowNumber: idx + (hasHeader ? 2 : 1),
      input: {
        name,
        categorySlug: resolvedCat,
        packSize: parsedVariants.variants[0]?.label ?? packSize,
        price: effectivePrice,
        mrp: mrpNum,
        variants:
          parsedVariants.variants.length > 0
            ? parsedVariants.variants
            : [{ label: packSize, price: effectivePrice, ...(mrpNum ? { mrp: mrpNum } : {}) }],
        description,
        ingredients: rawIngredients
          ? rawIngredients
              .split(/[;|]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
        image: image || undefined,
      },
      errors: [],
      rawName: name,
      rawCategory: rawCat,
    };
  });
}

export function generateSampleBulkCsv(): string {
  return [
    'name,categorySlug,packSize,price,mrp,variants,description,ingredients,image',
    '"Garam Masala Powder",masalas,"100 g",145,165,"100 g:145:165 | 250 g:320:360 | 500 g:610:690","Aromatic slow-roasted blend of cardamom, cinnamon, cloves, and shahi jeera.","Green Cardamom; Cinnamon; Cloves; Shahi Jeera; Black Pepper","/images/products/biryani-masala.jpg"',
    '"Gongura Pickle",pickles,"250 g",195,220,"250 g:195:220 | 500 g:365:410 | 1 kg:690:760","Tangy Andhra-style red sorrel leaf pickle tempered with garlic and mustard seeds.","Gongura Leaves; Red Chillies; Garlic; Sesame Oil; Mustard","/images/products/mango-pickle.jpg"',
    '"Kandi Podi (Lentil Spice)",masalas,"200 g",135,155,"200 g:135:155 | 400 g:255:290 | 1 kg Bulk:590:660","Classic hot steamed rice & ghee lentil powder made with roasted toor dal and red chillies.","Toor Dal; Chana Dal; Urad Dal; Red Chillies; Garlic; Cumin","/images/products/pappula-talimpu-powder.jpg"',
  ].join('\n');
}
