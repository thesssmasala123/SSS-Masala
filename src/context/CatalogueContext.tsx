import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import categoriesData from '../data/categories.json';
import productsData from '../data/products.json';
import {
  getBestSellers,
  getCategoryBySlug,
  getCategoryProductCount,
  getFeaturedProducts,
  getProductBySlug,
  getProductsByIds,
  getRelatedProducts,
  queryProducts,
  type ProductQueryOptions,
} from '../services/catalogueService';
import type { CategoryInfo, CategorySlug, Product, ProductVariant } from '../types/store';
import {
  applyVariantsToProduct,
  buildProductsFromInputs,
  type CreateProductInput,
} from '../utils/catalogueBulk';

const CATALOGUE_OVERLAY_STORAGE_KEY = 'sss_masala_custom_catalogue_v1';

interface CatalogueOverlay {
  addedProducts: Product[];
  addedCategories: CategoryInfo[];
  deletedCategorySlugs: string[];
  variantOverrides: Record<string, ProductVariant[]>;
  productOverrides: Record<string, Partial<Product>>;
  categoryOverrides: Record<string, Partial<CategoryInfo>>;
  deletedIds: string[];
}

export interface UpdateProductResult {
  ok: boolean;
  product?: Product;
  persistedToDb: boolean;
  error?: string;
}

export interface BulkAddResult {
  ok: boolean;
  added: Product[];
  persistedToDb: boolean;
  error?: string;
}

export interface BulkVariantsResult {
  ok: boolean;
  updatedCount: number;
  persistedToDb: boolean;
  error?: string;
}

interface CatalogueContextValue {
  categories: CategoryInfo[];
  products: Product[];
  dataSource: 'local' | 'mongodb';
  customProductCount: number;
  getCategoryBySlug: (slug: string) => CategoryInfo | undefined;
  getProductBySlug: (slug: string) => Product | undefined;
  getProductsByIds: (ids: string[]) => Product[];
  getBestSellers: (limit?: number) => Product[];
  getFeaturedProducts: (limit?: number) => Product[];
  getRelatedProducts: (product: Product, limit?: number) => Product[];
  getCategoryProductCount: (categorySlug: CategorySlug) => number;
  queryProducts: (options?: Omit<ProductQueryOptions, 'productsSource'>) => Product[];
  addBulkProducts: (inputs: CreateProductInput[]) => Promise<BulkAddResult>;
  updateProduct: (productId: string, updates: Partial<Product>) => Promise<UpdateProductResult>;
  createCategory: (
    name: string,
    options?: { shortDescription?: string; intro?: string; image?: string },
  ) => Promise<{ ok: boolean; category?: CategoryInfo; persistedToDb: boolean; error?: string }>;
  updateCategory: (
    slug: CategorySlug,
    updates: Partial<CategoryInfo>,
  ) => Promise<{ ok: boolean; category?: CategoryInfo; persistedToDb: boolean; error?: string }>;
  deleteCategory: (slug: CategorySlug) => Promise<{
    ok: boolean;
    reassignedTo?: string;
    movedCount?: number;
    persistedToDb: boolean;
    error?: string;
  }>;
  updateProductVariants: (
    productId: string,
    variants: ProductVariant[],
    mode?: 'append' | 'replace',
  ) => Promise<BulkVariantsResult>;
  applyBulkVariants: (
    productIds: string[],
    variants: ProductVariant[],
    mode?: 'append' | 'replace',
  ) => Promise<BulkVariantsResult>;
  deleteProduct: (
    productId: string,
  ) => Promise<{ ok: boolean; persistedToDb: boolean; error?: string }>;
  resetCustomCatalogue: () => void;
}

async function extractServerRejection(res: Response): Promise<string | null> {
  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    const errJson = (await res.json().catch(() => ({}))) as { error?: string };
    if (errJson.error) return errJson.error;
  }
  if (![400, 401, 403, 503].includes(res.status)) return null;
  const errJson = (await res.json().catch(() => ({}))) as { error?: string };
  return errJson.error ?? `Request rejected (${res.status}).`;
}

const initialCategories = categoriesData as CategoryInfo[];
const initialProducts = productsData as Product[];

const EMPTY_OVERLAY: CatalogueOverlay = {
  addedProducts: [],
  addedCategories: [],
  deletedCategorySlugs: [],
  variantOverrides: {},
  productOverrides: {},
  categoryOverrides: {},
  deletedIds: [],
};

function loadCatalogueOverlay(): CatalogueOverlay {
  if (typeof window === 'undefined') return EMPTY_OVERLAY;
  try {
    const raw = window.localStorage.getItem(CATALOGUE_OVERLAY_STORAGE_KEY);
    if (!raw) return EMPTY_OVERLAY;
    const parsed = JSON.parse(raw) as Partial<CatalogueOverlay>;
    return {
      addedProducts: Array.isArray(parsed.addedProducts) ? parsed.addedProducts : [],
      addedCategories: Array.isArray(parsed.addedCategories) ? parsed.addedCategories : [],
      deletedCategorySlugs: Array.isArray(parsed.deletedCategorySlugs)
        ? parsed.deletedCategorySlugs
        : [],
      variantOverrides:
        parsed.variantOverrides && typeof parsed.variantOverrides === 'object'
          ? parsed.variantOverrides
          : {},
      productOverrides:
        parsed.productOverrides && typeof parsed.productOverrides === 'object'
          ? parsed.productOverrides
          : {},
      categoryOverrides:
        parsed.categoryOverrides && typeof parsed.categoryOverrides === 'object'
          ? parsed.categoryOverrides
          : {},
      deletedIds: Array.isArray(parsed.deletedIds) ? parsed.deletedIds : [],
    };
  } catch {
    return EMPTY_OVERLAY;
  }
}

function saveCatalogueOverlay(overlay: CatalogueOverlay) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CATALOGUE_OVERLAY_STORAGE_KEY, JSON.stringify(overlay));
  } catch {
    // Ignore storage quota errors in sandboxed/private browsing
  }
}

function applyOverlayToProduct(product: Product, overlay: CatalogueOverlay): Product {
  const prodOverride = overlay.productOverrides[product.id];
  const merged = prodOverride ? { ...product, ...prodOverride } : product;
  const varOverride = overlay.variantOverrides[product.id];
  return varOverride && varOverride.length > 0
    ? applyVariantsToProduct(merged, varOverride, 'replace')
    : merged;
}

function mergeCatalogueWithOverlay(base: Product[], overlay: CatalogueOverlay): Product[] {
  const deletedSet = new Set(overlay.deletedIds);
  const existingIds = new Set<string>();
  const mergedBase = base
    .filter((p) => !deletedSet.has(p.id))
    .map((p) => {
      existingIds.add(p.id);
      return applyOverlayToProduct(p, overlay);
    });

  const extra = overlay.addedProducts
    .filter((p) => !deletedSet.has(p.id) && !existingIds.has(p.id))
    .map((p) => applyOverlayToProduct(p, overlay));

  return [...mergedBase, ...extra];
}

const CatalogueContext = createContext<CatalogueContextValue | null>(null);

export function CatalogueProvider({ children }: { children: ReactNode }) {
  const [baseCategories, setBaseCategories] = useState<CategoryInfo[]>(initialCategories);
  const [baseProducts, setBaseProducts] = useState<Product[]>(initialProducts);
  const [overlay, setOverlay] = useState<CatalogueOverlay>(() => loadCatalogueOverlay());
  const [dataSource, setDataSource] = useState<'local' | 'mongodb'>('local');

  const categories = useMemo(() => {
    const deletedCatSet = new Set(overlay.deletedCategorySlugs);
    const mergedMap = new Map<string, CategoryInfo>();
    for (const cat of baseCategories) {
      if (!deletedCatSet.has(cat.slug)) {
        mergedMap.set(cat.slug, cat);
      }
    }
    for (const cat of overlay.addedCategories) {
      if (!deletedCatSet.has(cat.slug) && !mergedMap.has(cat.slug)) {
        mergedMap.set(cat.slug, cat);
      }
    }
    return Array.from(mergedMap.values()).map((cat) => {
      const catOverride = overlay.categoryOverrides[cat.slug];
      return catOverride ? { ...cat, ...catOverride } : cat;
    });
  }, [baseCategories, overlay.addedCategories, overlay.deletedCategorySlugs, overlay.categoryOverrides]);

  useEffect(() => {
    const controller = new AbortController();

    async function hydrateFromApi() {
      try {
        const [catRes, prodRes] = await Promise.all([
          fetch('/api/categories', { signal: controller.signal, cache: 'no-store' }),
          fetch('/api/products', { signal: controller.signal, cache: 'no-store' }),
        ]);

        let syncedCategoriesFromDb = false;
        let syncedProductsFromDb = false;

        if (catRes.ok) {
          const catJson = (await catRes.json()) as {
            source?: string;
            categories?: CategoryInfo[];
          };
          if (
            catJson.source === 'mongodb' &&
            Array.isArray(catJson.categories) &&
            catJson.categories.length > 0
          ) {
            syncedCategoriesFromDb = true;
            setBaseCategories(catJson.categories);
          }
        }

        if (prodRes.ok) {
          const prodJson = (await prodRes.json()) as {
            source?: string;
            products?: Product[];
          };
          if (
            prodJson.source === 'mongodb' &&
            Array.isArray(prodJson.products) &&
            prodJson.products.length > 0
          ) {
            syncedProductsFromDb = true;
            setBaseProducts(prodJson.products);
            setDataSource('mongodb');
          }
        }

        if (syncedCategoriesFromDb || syncedProductsFromDb) {
          setOverlay((prev) => {
            const next: CatalogueOverlay = {
              addedProducts: syncedProductsFromDb ? [] : prev.addedProducts,
              addedCategories: syncedCategoriesFromDb ? [] : prev.addedCategories,
              deletedCategorySlugs: syncedCategoriesFromDb ? [] : prev.deletedCategorySlugs,
              variantOverrides: syncedProductsFromDb ? {} : prev.variantOverrides,
              productOverrides: syncedProductsFromDb ? {} : prev.productOverrides,
              categoryOverrides: syncedCategoriesFromDb ? {} : prev.categoryOverrides,
              deletedIds: syncedProductsFromDb ? [] : prev.deletedIds,
            };
            saveCatalogueOverlay(next);
            return next;
          });
        }
      } catch {
        // Keep local JSON fallback seamlessly when API server is offline or running tests
      }
    }

    void hydrateFromApi();
    return () => controller.abort();
  }, []);

  const products = useMemo(
    () => mergeCatalogueWithOverlay(baseProducts, overlay),
    [baseProducts, overlay],
  );

  const persistOverlay = useCallback((updater: (prev: CatalogueOverlay) => CatalogueOverlay) => {
    setOverlay((prev) => {
      const next = updater(prev);
      saveCatalogueOverlay(next);
      return next;
    });
  }, []);

  const addBulkProducts = useCallback(
    async (inputs: CreateProductInput[]): Promise<BulkAddResult> => {
      if (inputs.length === 0) {
        return { ok: false, added: [], persistedToDb: false, error: 'Add at least one product.' };
      }

      let persistedToDb = false;
      let addedProducts = buildProductsFromInputs(inputs, categories, products);

      try {
        const res = await fetch('/api/products/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ items: inputs }),
        });

        if (res.ok) {
          const json = (await res.json()) as {
            ok?: boolean;
            source?: string;
            products?: Product[];
          };
          if (Array.isArray(json.products) && json.products.length > 0) {
            addedProducts = json.products;
          }
          if (json.source === 'mongodb') {
            persistedToDb = true;
            setBaseProducts((prev) => [...prev, ...addedProducts]);
            return { ok: true, added: addedProducts, persistedToDb: true };
          }
        } else {
          const rejection = await extractServerRejection(res);
          if (rejection) {
            return { ok: false, added: [], persistedToDb: false, error: rejection };
          }
        }
      } catch {
        // Store cleanly in browser storage fallback when backend server isn't running
      }

      persistOverlay((prev) => ({
        ...prev,
        addedProducts: [...prev.addedProducts, ...addedProducts],
      }));

      return { ok: true, added: addedProducts, persistedToDb };
    },
    [categories, products, persistOverlay],
  );

  const updateProduct = useCallback(
    async (productId: string, updates: Partial<Product>): Promise<UpdateProductResult> => {
      const target = products.find((p) => p.id === productId);
      if (!target) {
        return { ok: false, persistedToDb: false, error: 'Product not found.' };
      }

      const trimmedName =
        updates.name !== undefined ? updates.name.trim() : target.name;
      if (!trimmedName) {
        return { ok: false, persistedToDb: false, error: 'Product name cannot be empty.' };
      }

      const nextCategorySlug = updates.categorySlug ?? target.categorySlug;
      const nextCategory =
        categories.find((c) => c.slug === nextCategorySlug)?.name ?? target.category;

      const nextVariants =
        updates.variants && updates.variants.length > 0
          ? updates.variants
          : target.variants && target.variants.length > 0
            ? target.variants
            : [{ label: target.packSize, price: target.price, ...(target.mrp ? { mrp: target.mrp } : {}) }];

      const primaryVariant = nextVariants[0];
      const nextPrice =
        updates.variants && updates.variants.length > 0
          ? primaryVariant.price
          : updates.price !== undefined
            ? Math.round(updates.price)
            : target.price;
      const nextPackSize =
        updates.variants && updates.variants.length > 0
          ? primaryVariant.label
          : updates.packSize !== undefined
            ? updates.packSize.trim() || target.packSize
            : target.packSize;
      const nextMrp =
        updates.variants && updates.variants.length > 0
          ? primaryVariant.mrp
          : 'mrp' in updates
            ? updates.mrp && updates.mrp > nextPrice
              ? Math.round(updates.mrp)
              : undefined
            : target.mrp;

      if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
        return { ok: false, persistedToDb: false, error: 'Price must be greater than zero.' };
      }

      const syncedVariants = nextVariants.map((v, index) =>
        index === 0 && !updates.variants
          ? {
              label: nextPackSize,
              price: nextPrice,
              ...(nextMrp && nextMrp > nextPrice ? { mrp: nextMrp } : {}),
            }
          : v,
      );

      const incomingGallery = Array.isArray(updates.gallery)
        ? Array.from(new Set(updates.gallery.map((g) => g.trim()).filter(Boolean))).slice(0, 12)
        : undefined;
      const nextImage =
        updates.image !== undefined
          ? updates.image.trim()
          : incomingGallery?.[0] ?? target.image;
      const resolvedPrimaryImage = nextImage || target.image;
      const resolvedGallery =
        incomingGallery && incomingGallery.length > 0
          ? [
              resolvedPrimaryImage,
              ...incomingGallery.filter((g) => g !== resolvedPrimaryImage),
            ].slice(0, 12)
          : nextImage && nextImage !== target.image
            ? [
                nextImage,
                ...(target.gallery ?? []).filter((g) => g !== target.image && g !== nextImage),
              ]
            : target.gallery;

      const mergedLocal: Product = {
        ...target,
        ...updates,
        name: trimmedName,
        categorySlug: nextCategorySlug,
        category: nextCategory,
        price: nextPrice,
        packSize: nextPackSize,
        variants: syncedVariants,
        image: resolvedPrimaryImage,
        gallery: resolvedGallery,
      };
      if (nextMrp && nextMrp > nextPrice) {
        mergedLocal.mrp = nextMrp;
      } else {
        delete mergedLocal.mrp;
      }

      let finalProduct = mergedLocal;
      let persistedToDb = false;

      try {
        const res = await fetch(`/api/products/${encodeURIComponent(productId)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            name: mergedLocal.name,
            categorySlug: mergedLocal.categorySlug,
            subcategory: mergedLocal.subcategory ?? '',
            description: mergedLocal.description,
            ingredients: mergedLocal.ingredients,
            allergenNote: mergedLocal.allergenNote ?? '',
            storage: mergedLocal.storage,
            tags: mergedLocal.tags,
            image: mergedLocal.image,
            gallery: mergedLocal.gallery,
            featured: mergedLocal.featured,
            bestSeller: mergedLocal.bestSeller,
            stockStatus: mergedLocal.stockStatus,
            variants: mergedLocal.variants,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { source?: string; product?: Product };
          if (json.product) {
            finalProduct = json.product;
          }
          if (json.source === 'mongodb') {
            persistedToDb = true;
            setBaseProducts((prev) =>
              prev.map((p) => (p.id === productId ? finalProduct : p)),
            );
            persistOverlay((prev) => {
              if (!prev.productOverrides[productId] && !prev.variantOverrides[productId]) {
                return prev;
              }
              const nextProductOverrides = { ...prev.productOverrides };
              const nextVariantOverrides = { ...prev.variantOverrides };
              delete nextProductOverrides[productId];
              delete nextVariantOverrides[productId];
              return {
                ...prev,
                productOverrides: nextProductOverrides,
                variantOverrides: nextVariantOverrides,
              };
            });
          }
        } else {
          const rejection = await extractServerRejection(res);
          if (rejection) {
            return { ok: false, persistedToDb: false, error: rejection };
          }
        }
      } catch {
        // Fallback persisted below
      }

      if (!persistedToDb) {
        persistOverlay((prev) => {
          const nextVarOverrides = { ...prev.variantOverrides };
          delete nextVarOverrides[productId];
          return {
            ...prev,
            variantOverrides: nextVarOverrides,
            productOverrides: {
              ...prev.productOverrides,
              [productId]: finalProduct,
            },
          };
        });
      }

      return { ok: true, product: finalProduct, persistedToDb };
    },
    [categories, products, persistOverlay],
  );

  const updateProductVariants = useCallback(
    async (
      productId: string,
      variants: ProductVariant[],
      mode: 'append' | 'replace' = 'replace',
    ): Promise<BulkVariantsResult> => {
      const target = products.find((p) => p.id === productId);
      if (!target) {
        return { ok: false, updatedCount: 0, persistedToDb: false, error: 'Product not found.' };
      }

      const updatedLocal = applyVariantsToProduct(target, variants, mode);
      let finalVariants = updatedLocal.variants ?? variants;
      let persistedToDb = false;

      try {
        const res = await fetch(`/api/products/${encodeURIComponent(productId)}/variants`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ variants, mode }),
        });
        if (res.ok) {
          const json = (await res.json()) as { source?: string; product?: Product };
          if (json.product?.variants) {
            finalVariants = json.product.variants;
          }
          if (json.source === 'mongodb') {
            persistedToDb = true;
            setBaseProducts((prev) =>
              prev.map((p) =>
                p.id === productId ? applyVariantsToProduct(p, finalVariants, 'replace') : p,
              ),
            );
            persistOverlay((prev) => {
              if (!prev.variantOverrides[productId]) return prev;
              const nextVariantOverrides = { ...prev.variantOverrides };
              delete nextVariantOverrides[productId];
              return { ...prev, variantOverrides: nextVariantOverrides };
            });
          }
        } else {
          const rejection = await extractServerRejection(res);
          if (rejection) {
            return { ok: false, updatedCount: 0, persistedToDb: false, error: rejection };
          }
        }
      } catch {
        // Fallback persisted below
      }

      if (!persistedToDb) {
        persistOverlay((prev) => ({
          ...prev,
          variantOverrides: {
            ...prev.variantOverrides,
            [productId]: finalVariants,
          },
        }));
      }

      return { ok: true, updatedCount: 1, persistedToDb };
    },
    [products, persistOverlay],
  );

  const applyBulkVariants = useCallback(
    async (
      productIds: string[],
      variants: ProductVariant[],
      mode: 'append' | 'replace' = 'append',
    ): Promise<BulkVariantsResult> => {
      if (productIds.length === 0) {
        return {
          ok: false,
          updatedCount: 0,
          persistedToDb: false,
          error: 'Select at least one product.',
        };
      }

      const idSet = new Set(productIds);
      const updatedMap = new Map<string, ProductVariant[]>();
      for (const product of products) {
        if (!idSet.has(product.id)) continue;
        const merged = applyVariantsToProduct(product, variants, mode);
        if (merged.variants) {
          updatedMap.set(product.id, merged.variants);
        }
      }

      let persistedToDb = false;
      try {
        const res = await fetch('/api/products/bulk-variants', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ productIds, variants, mode }),
        });
        if (res.ok) {
          const json = (await res.json()) as { source?: string; products?: Product[] };
          if (json.source === 'mongodb') {
            persistedToDb = true;
            const serverMap = new Map((json.products ?? []).map((p) => [p.id, p]));
            setBaseProducts((prev) => prev.map((p) => serverMap.get(p.id) ?? p));
            persistOverlay((prev) => {
              const nextVariantOverrides = { ...prev.variantOverrides };
              let changed = false;
              idSet.forEach((id) => {
                if (id in nextVariantOverrides) {
                  delete nextVariantOverrides[id];
                  changed = true;
                }
              });
              return changed ? { ...prev, variantOverrides: nextVariantOverrides } : prev;
            });
          }
        } else {
          const rejection = await extractServerRejection(res);
          if (rejection) {
            return { ok: false, updatedCount: 0, persistedToDb: false, error: rejection };
          }
        }
      } catch {
        // Fallback persisted below
      }

      if (!persistedToDb) {
        persistOverlay((prev) => {
          const nextOverrides = { ...prev.variantOverrides };
          updatedMap.forEach((v, id) => {
            nextOverrides[id] = v;
          });
          return { ...prev, variantOverrides: nextOverrides };
        });
      }

      return { ok: true, updatedCount: updatedMap.size, persistedToDb };
    },
    [products, persistOverlay],
  );

  const deleteProduct = useCallback(
    async (
      productId: string,
    ): Promise<{ ok: boolean; persistedToDb: boolean; error?: string }> => {
      let persistedToDb = false;
      try {
        const res = await fetch(`/api/products/${encodeURIComponent(productId)}`, {
          method: 'DELETE',
          credentials: 'include',
        });
        if (res.ok) {
          const json = (await res.json()) as { source?: string };
          if (json.source === 'mongodb') {
            persistedToDb = true;
            setBaseProducts((prev) => prev.filter((p) => p.id !== productId));
          }
        } else {
          const rejection = await extractServerRejection(res);
          if (rejection) {
            return { ok: false, persistedToDb: false, error: rejection };
          }
        }
      } catch {
        // Fallback handled below
      }

      persistOverlay((prev) => ({
        ...prev,
        addedProducts: prev.addedProducts.filter((p) => p.id !== productId),
        deletedIds: [...prev.deletedIds, productId],
      }));

      return { ok: true, persistedToDb };
    },
    [persistOverlay],
  );

  const resetCustomCatalogue = useCallback(() => {
    setOverlay(EMPTY_OVERLAY);
    saveCatalogueOverlay(EMPTY_OVERLAY);
  }, []);

  const createCategory = useCallback(
    async (
      name: string,
      options?: { shortDescription?: string; intro?: string; image?: string },
    ): Promise<{ ok: boolean; category?: CategoryInfo; persistedToDb: boolean; error?: string }> => {
      const trimmedName = name.trim();
      if (!trimmedName) {
        return { ok: false, persistedToDb: false, error: 'Category name cannot be empty.' };
      }

      const existingMatch = categories.find(
        (c) => c.name.trim().toLowerCase() === trimmedName.toLowerCase(),
      );
      if (existingMatch) {
        return {
          ok: true,
          category: existingMatch,
          persistedToDb: dataSource === 'mongodb',
        };
      }

      const baseSlug =
        trimmedName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'custom-category';
      const taken = new Set(categories.map((c) => c.slug));
      let slug = baseSlug;
      let counter = 2;
      while (taken.has(slug)) {
        slug = `${baseSlug}-${counter}`;
        counter += 1;
      }

      const newCategory: CategoryInfo = {
        slug,
        name: trimmedName,
        shortDescription:
          options?.shortDescription?.trim() ||
          `Explore ${trimmedName} carefully sourced and packed for your kitchen.`,
        intro:
          options?.intro?.trim() ||
          `Browse our curated ${trimmedName} range prepared with quality ingredients.`,
        image: options?.image?.trim() || '/images/products/mirchi-powder.jpg',
        filterLabel: 'Type',
        subcategories: ['Standard'],
      };

      let finalCategory = newCategory;
      let persistedToDb = false;

      try {
        const res = await fetch('/api/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(newCategory),
        });
        if (res.ok) {
          const json = (await res.json()) as { source?: string; category?: CategoryInfo };
          if (json.category) {
            finalCategory = json.category;
          }
          if (json.source === 'mongodb') {
            persistedToDb = true;
            setBaseCategories((prev) =>
              prev.some((c) => c.slug === finalCategory.slug) ? prev : [...prev, finalCategory],
            );
            return { ok: true, category: finalCategory, persistedToDb: true };
          }
        } else {
          const rejection = await extractServerRejection(res);
          if (rejection) {
            return { ok: false, persistedToDb: false, error: rejection };
          }
        }
      } catch {
        // Local storage fallback handled below
      }

      persistOverlay((prev) => ({
        ...prev,
        deletedCategorySlugs: prev.deletedCategorySlugs.filter((s) => s !== finalCategory.slug),
        addedCategories: [...prev.addedCategories, finalCategory],
      }));

      return { ok: true, category: finalCategory, persistedToDb };
    },
    [categories, dataSource, persistOverlay],
  );

  const updateCategory = useCallback(
    async (
      slug: CategorySlug,
      updates: Partial<CategoryInfo>,
    ): Promise<{ ok: boolean; category?: CategoryInfo; persistedToDb: boolean; error?: string }> => {
      const target = categories.find((c) => c.slug === slug);
      if (!target) {
        return { ok: false, persistedToDb: false, error: 'Category not found.' };
      }

      const nextName = updates.name !== undefined ? updates.name.trim() : target.name;
      if (!nextName) {
        return { ok: false, persistedToDb: false, error: 'Category name cannot be empty.' };
      }

      const nextCategory: CategoryInfo = {
        ...target,
        ...updates,
        name: nextName,
        shortDescription:
          updates.shortDescription !== undefined
            ? updates.shortDescription.trim() || target.shortDescription
            : target.shortDescription,
        intro: updates.intro !== undefined ? updates.intro.trim() || target.intro : target.intro,
        filterLabel:
          updates.filterLabel !== undefined
            ? updates.filterLabel.trim() || target.filterLabel
            : target.filterLabel,
        image: updates.image !== undefined ? updates.image.trim() || target.image : target.image,
      };

      let finalCategory = nextCategory;
      let persistedToDb = false;

      try {
        const res = await fetch(`/api/categories/${encodeURIComponent(slug)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(nextCategory),
        });
        if (res.ok) {
          const json = (await res.json()) as { source?: string; category?: CategoryInfo };
          if (json.category) {
            finalCategory = json.category;
          }
          if (json.source === 'mongodb') {
            persistedToDb = true;
            setBaseCategories((prev) => prev.map((c) => (c.slug === slug ? finalCategory : c)));
            setBaseProducts((prev) =>
              prev.map((p) => (p.categorySlug === slug ? { ...p, category: finalCategory.name } : p)),
            );
          }
        } else {
          const rejection = await extractServerRejection(res);
          if (rejection) {
            return { ok: false, persistedToDb: false, error: rejection };
          }
        }
      } catch {
        // Local storage fallback handled below
      }

      if (!persistedToDb) {
        persistOverlay((prev) => ({
          ...prev,
          categoryOverrides: {
            ...prev.categoryOverrides,
            [slug]: finalCategory,
          },
        }));
      }

      return { ok: true, category: finalCategory, persistedToDb };
    },
    [categories, persistOverlay],
  );

  const deleteCategory = useCallback(
    async (
      slug: CategorySlug,
    ): Promise<{
      ok: boolean;
      reassignedTo?: string;
      movedCount?: number;
      persistedToDb: boolean;
      error?: string;
    }> => {
      const target = categories.find((c) => c.slug === slug);
      if (!target) {
        return { ok: false, persistedToDb: false, error: 'Category not found.' };
      }
      if (categories.length <= 1) {
        return {
          ok: false,
          persistedToDb: false,
          error: 'Cannot delete the only remaining category.',
        };
      }

      const fallback = categories.find((c) => c.slug !== slug) ?? categories[0];
      const localAffected = products.filter((p) => p.categorySlug === slug);
      let movedCount = localAffected.length;
      let reassignedTo = fallback.name;
      let persistedToDb = false;

      try {
        const res = await fetch(`/api/categories/${encodeURIComponent(slug)}`, {
          method: 'DELETE',
          credentials: 'include',
        });
        if (res.ok) {
          const json = (await res.json()) as {
            source?: string;
            reassignedTo?: string;
            movedCount?: number;
          };
          if (json.reassignedTo) reassignedTo = json.reassignedTo;
          if (typeof json.movedCount === 'number') movedCount = json.movedCount;
          if (json.source === 'mongodb') {
            persistedToDb = true;
            setBaseCategories((prev) => prev.filter((c) => c.slug !== slug));
            setBaseProducts((prev) =>
              prev.map((p) =>
                p.categorySlug === slug
                  ? { ...p, categorySlug: fallback.slug, category: fallback.name }
                  : p,
              ),
            );
            persistOverlay((prev) => ({
              ...prev,
              addedCategories: prev.addedCategories.filter((c) => c.slug !== slug),
              deletedCategorySlugs: prev.deletedCategorySlugs.filter((s) => s !== slug),
            }));
            return { ok: true, reassignedTo, movedCount, persistedToDb: true };
          }
        } else {
          const rejection = await extractServerRejection(res);
          if (rejection) {
            return { ok: false, persistedToDb: false, error: rejection };
          }
        }
      } catch {
        // Local storage fallback handled below
      }

      persistOverlay((prev) => {
        const nextOverrides = { ...prev.productOverrides };
        for (const p of localAffected) {
          const existingOverride = nextOverrides[p.id] ?? {};
          nextOverrides[p.id] = {
            ...existingOverride,
            categorySlug: fallback.slug,
            category: fallback.name,
          };
        }
        const nextCatOverrides = { ...prev.categoryOverrides };
        delete nextCatOverrides[slug];

        return {
          ...prev,
          addedCategories: prev.addedCategories.filter((c) => c.slug !== slug),
          deletedCategorySlugs: prev.deletedCategorySlugs.includes(slug)
            ? prev.deletedCategorySlugs
            : [...prev.deletedCategorySlugs, slug],
          addedProducts: prev.addedProducts.map((p) =>
            p.categorySlug === slug
              ? { ...p, categorySlug: fallback.slug, category: fallback.name }
              : p,
          ),
          productOverrides: nextOverrides,
          categoryOverrides: nextCatOverrides,
        };
      });

      return { ok: true, reassignedTo, movedCount, persistedToDb };
    },
    [categories, products, persistOverlay],
  );

  const value = useMemo<CatalogueContextValue>(
    () => ({
      categories,
      products,
      dataSource,
      customProductCount:
        overlay.addedProducts.length +
        overlay.addedCategories.length +
        overlay.deletedCategorySlugs.length +
        Object.keys(overlay.productOverrides).length,
      getCategoryBySlug: (slug) => getCategoryBySlug(slug, categories),
      getProductBySlug: (slug) => getProductBySlug(slug, products),
      getProductsByIds: (ids) => getProductsByIds(ids, products),
      getBestSellers: (limit) => getBestSellers(limit, products),
      getFeaturedProducts: (limit) => getFeaturedProducts(limit, products),
      getRelatedProducts: (product, limit) => getRelatedProducts(product, limit, products),
      getCategoryProductCount: (slug) => getCategoryProductCount(slug, products),
      queryProducts: (options) => queryProducts({ ...options, productsSource: products }),
      addBulkProducts,
      updateProduct,
      createCategory,
      updateCategory,
      deleteCategory,
      updateProductVariants,
      applyBulkVariants,
      deleteProduct,
      resetCustomCatalogue,
    }),
    [
      categories,
      products,
      dataSource,
      overlay.addedProducts.length,
      overlay.addedCategories.length,
      overlay.deletedCategorySlugs.length,
      overlay.productOverrides,
      addBulkProducts,
      updateProduct,
      createCategory,
      updateCategory,
      deleteCategory,
      updateProductVariants,
      applyBulkVariants,
      deleteProduct,
      resetCustomCatalogue,
    ],
  );

  return <CatalogueContext.Provider value={value}>{children}</CatalogueContext.Provider>;
}

export function useCatalogue(): CatalogueContextValue {
  const ctx = useContext(CatalogueContext);
  if (!ctx) {
    throw new Error('useCatalogue must be used within a CatalogueProvider');
  }
  return ctx;
}
