import categoriesData from '../data/categories.json';
import productsData from '../data/products.json';
import type {
  CategoryInfo,
  CategorySlug,
  PriceRangeKey,
  Product,
  SortOption,
} from '../types/store';

const categories = categoriesData as CategoryInfo[];
const products = productsData as Product[];

export function getAllCategories(): CategoryInfo[] {
  return categories;
}

export function getCategoryBySlug(slug: string): CategoryInfo | undefined {
  return categories.find((cat) => cat.slug === slug);
}

export function getAllProducts(): Product[] {
  return products;
}

export function getProductBySlug(slug: string): Product | undefined {
  return products.find((product) => product.slug === slug);
}

export function getProductsByIds(ids: string[]): Product[] {
  const idSet = new Set(ids);
  return products.filter((product) => idSet.has(product.id));
}

export function getBestSellers(limit = 4): Product[] {
  return products.filter((product) => product.bestSeller).slice(0, limit);
}

export function getFeaturedProducts(limit = 4): Product[] {
  return products.filter((product) => product.featured).slice(0, limit);
}

export function getRelatedProducts(product: Product, limit = 4): Product[] {
  const sameCategory = products.filter(
    (item) => item.categorySlug === product.categorySlug && item.id !== product.id,
  );
  if (sameCategory.length >= limit) {
    return sameCategory.slice(0, limit);
  }
  const others = products.filter(
    (item) => item.categorySlug !== product.categorySlug && item.id !== product.id && item.featured,
  );
  return [...sameCategory, ...others].slice(0, limit);
}

export function getCategoryProductCount(categorySlug: CategorySlug): number {
  return products.filter((product) => product.categorySlug === categorySlug).length;
}

export interface ProductQueryOptions {
  query?: string;
  category?: string;
  subcategory?: string;
  priceRange?: PriceRangeKey;
  sort?: SortOption;
  onlyProductIds?: string[];
}

function matchesPriceRange(price: number, priceRange: PriceRangeKey): boolean {
  switch (priceRange) {
    case 'under-150':
      return price < 150;
    case '150-300':
      return price >= 150 && price <= 300;
    case 'above-300':
      return price > 300;
    case 'all':
    default:
      return true;
  }
}

export function queryProducts(options: ProductQueryOptions = {}): Product[] {
  const {
    query = '',
    category = 'all',
    subcategory = 'all',
    priceRange = 'all',
    sort = 'featured',
    onlyProductIds,
  } = options;

  const normalizedQuery = query.trim().toLowerCase();
  const idFilter = onlyProductIds ? new Set(onlyProductIds) : null;

  const filtered = products.filter((product) => {
    if (idFilter && !idFilter.has(product.id)) {
      return false;
    }

    if (category && category !== 'all' && product.categorySlug !== category) {
      return false;
    }

    if (subcategory && subcategory !== 'all' && product.subcategory !== subcategory) {
      return false;
    }

    if (!matchesPriceRange(product.price, priceRange)) {
      return false;
    }

    if (normalizedQuery) {
      const searchableText = [
        product.name,
        product.category,
        product.subcategory ?? '',
        product.description,
        product.packSize,
        ...product.tags,
        ...product.ingredients,
      ]
        .join(' ')
        .toLowerCase();

      if (!searchableText.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];
  switch (sort) {
    case 'price-asc':
      sorted.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.price - a.price || a.name.localeCompare(b.name));
      break;
    case 'name-asc':
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case 'featured':
    default:
      sorted.sort((a, b) => {
        const scoreA = (a.bestSeller ? 2 : 0) + (a.featured ? 1 : 0);
        const scoreB = (b.bestSeller ? 2 : 0) + (b.featured ? 1 : 0);
        return scoreB - scoreA || a.id.localeCompare(b.id);
      });
      break;
  }

  return sorted;
}
