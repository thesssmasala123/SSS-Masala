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
  variantOverrides: Record<string, ProductVariant[]>;
  deletedIds: string[];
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
  if (![400, 401, 403, 503].includes(res.status)) return null;
  const errJson = (await res.json().catch(() => ({}))) as { error?: string };
  return errJson.error ?? `Request rejected (${res.status}).`;
}

const initialCategories = categoriesData as CategoryInfo[];
const initialProducts = productsData as Product[];

const EMPTY_OVERLAY: CatalogueOverlay = {
  addedProducts: [],
  variantOverrides: {},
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
      variantOverrides:
        parsed.variantOverrides && typeof parsed.variantOverrides === 'object'
          ? parsed.variantOverrides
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

function mergeCatalogueWithOverlay(base: Product[], overlay: CatalogueOverlay): Product[] {
  const deletedSet = new Set(overlay.deletedIds);
  const existingIds = new Set<string>();
  const mergedBase = base
    .filter((p) => !deletedSet.has(p.id))
    .map((p) => {
      existingIds.add(p.id);
      const override = overlay.variantOverrides[p.id];
      return override && override.length > 0 ? applyVariantsToProduct(p, override, 'replace') : p;
    });

  const extra = overlay.addedProducts
    .filter((p) => !deletedSet.has(p.id) && !existingIds.has(p.id))
    .map((p) => {
      const override = overlay.variantOverrides[p.id];
      return override && override.length > 0 ? applyVariantsToProduct(p, override, 'replace') : p;
    });

  return [...mergedBase, ...extra];
}

const CatalogueContext = createContext<CatalogueContextValue | null>(null);

export function CatalogueProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<CategoryInfo[]>(initialCategories);
  const [baseProducts, setBaseProducts] = useState<Product[]>(initialProducts);
  const [overlay, setOverlay] = useState<CatalogueOverlay>(() => loadCatalogueOverlay());
  const [dataSource, setDataSource] = useState<'local' | 'mongodb'>('local');

  useEffect(() => {
    const controller = new AbortController();

    async function hydrateFromApi() {
      try {
        const [catRes, prodRes] = await Promise.all([
          fetch('/api/categories', { signal: controller.signal }),
          fetch('/api/products', { signal: controller.signal }),
        ]);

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
            setCategories(catJson.categories);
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
            setBaseProducts(prodJson.products);
            setDataSource('mongodb');
          }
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

  const value = useMemo<CatalogueContextValue>(
    () => ({
      categories,
      products,
      dataSource,
      customProductCount: overlay.addedProducts.length,
      getCategoryBySlug: (slug) => getCategoryBySlug(slug, categories),
      getProductBySlug: (slug) => getProductBySlug(slug, products),
      getProductsByIds: (ids) => getProductsByIds(ids, products),
      getBestSellers: (limit) => getBestSellers(limit, products),
      getFeaturedProducts: (limit) => getFeaturedProducts(limit, products),
      getRelatedProducts: (product, limit) => getRelatedProducts(product, limit, products),
      getCategoryProductCount: (slug) => getCategoryProductCount(slug, products),
      queryProducts: (options) => queryProducts({ ...options, productsSource: products }),
      addBulkProducts,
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
      addBulkProducts,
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
