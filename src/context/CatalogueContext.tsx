import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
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
import type { CategoryInfo, CategorySlug, Product } from '../types/store';

interface CatalogueContextValue {
  categories: CategoryInfo[];
  products: Product[];
  dataSource: 'local' | 'mongodb';
  getCategoryBySlug: (slug: string) => CategoryInfo | undefined;
  getProductBySlug: (slug: string) => Product | undefined;
  getProductsByIds: (ids: string[]) => Product[];
  getBestSellers: (limit?: number) => Product[];
  getFeaturedProducts: (limit?: number) => Product[];
  getRelatedProducts: (product: Product, limit?: number) => Product[];
  getCategoryProductCount: (categorySlug: CategorySlug) => number;
  queryProducts: (options?: Omit<ProductQueryOptions, 'productsSource'>) => Product[];
}

const initialCategories = categoriesData as CategoryInfo[];
const initialProducts = productsData as Product[];

const CatalogueContext = createContext<CatalogueContextValue | null>(null);

export function CatalogueProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<CategoryInfo[]>(initialCategories);
  const [products, setProducts] = useState<Product[]>(initialProducts);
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
            setProducts(prodJson.products);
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

  const value = useMemo<CatalogueContextValue>(
    () => ({
      categories,
      products,
      dataSource,
      getCategoryBySlug: (slug) => getCategoryBySlug(slug, categories),
      getProductBySlug: (slug) => getProductBySlug(slug, products),
      getProductsByIds: (ids) => getProductsByIds(ids, products),
      getBestSellers: (limit) => getBestSellers(limit, products),
      getFeaturedProducts: (limit) => getFeaturedProducts(limit, products),
      getRelatedProducts: (product, limit) => getRelatedProducts(product, limit, products),
      getCategoryProductCount: (slug) => getCategoryProductCount(slug, products),
      queryProducts: (options) => queryProducts({ ...options, productsSource: products }),
    }),
    [categories, products, dataSource],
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
