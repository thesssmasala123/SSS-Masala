import categoriesData from '../data/categories.json';
import productsData from '../data/products.json';
import type {
  CategoryInfo,
  CategorySlug,
  PriceRangeKey,
  Product,
  SortOption,
} from '../types/store';

const defaultCategories = categoriesData as CategoryInfo[];
const defaultProducts = productsData as Product[];

export function getAllCategories(source: CategoryInfo[] = defaultCategories): CategoryInfo[] {
  return source;
}

export function getCategoryBySlug(
  slug: string,
  source: CategoryInfo[] = defaultCategories,
): CategoryInfo | undefined {
  return source.find((cat) => cat.slug === slug);
}

export function getAllProducts(source: Product[] = defaultProducts): Product[] {
  return source;
}

export function getProductBySlug(
  slug: string,
  source: Product[] = defaultProducts,
): Product | undefined {
  return source.find((product) => product.slug === slug);
}

export function getProductsByIds(
  ids: string[],
  source: Product[] = defaultProducts,
): Product[] {
  const idSet = new Set(ids);
  return source.filter((product) => idSet.has(product.id));
}

export function getBestSellers(limit = 4, source: Product[] = defaultProducts): Product[] {
  return source.filter((product) => product.bestSeller).slice(0, limit);
}

export function getFeaturedProducts(
  limit = 4,
  source: Product[] = defaultProducts,
): Product[] {
  return source.filter((product) => product.featured).slice(0, limit);
}

export function getRelatedProducts(
  product: Product,
  limit = 4,
  source: Product[] = defaultProducts,
): Product[] {
  const sameCategory = source.filter(
    (item) => item.categorySlug === product.categorySlug && item.id !== product.id,
  );
  if (sameCategory.length >= limit) {
    return sameCategory.slice(0, limit);
  }
  const others = source.filter(
    (item) => item.categorySlug !== product.categorySlug && item.id !== product.id && item.featured,
  );
  return [...sameCategory, ...others].slice(0, limit);
}

export function getCategoryProductCount(
  categorySlug: CategorySlug,
  source: Product[] = defaultProducts,
): number {
  return source.filter((product) => product.categorySlug === categorySlug).length;
}

export interface ProductQueryOptions {
  query?: string;
  category?: string;
  subcategory?: string;
  priceRange?: PriceRangeKey;
  sort?: SortOption;
  onlyProductIds?: string[];
  productsSource?: Product[];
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

function matchesText(haystack: string, normalizedQuery: string, queryTokens: string[]): boolean {
  if (haystack.includes(normalizedQuery)) {
    return true;
  }
  return queryTokens.length > 1 && queryTokens.every((token) => haystack.includes(token));
}

export function queryProducts(options: ProductQueryOptions = {}): Product[] {
  const {
    query = '',
    category = 'all',
    subcategory = 'all',
    priceRange = 'all',
    sort = 'featured',
    onlyProductIds,
    productsSource = defaultProducts,
  } = options;

  const normalizedQuery = query.trim().toLowerCase().replace(/\s+/g, ' ');
  const queryTokens = normalizedQuery ? normalizedQuery.split(' ') : [];
  const idFilter = onlyProductIds ? new Set(onlyProductIds) : null;

  const baseFiltered = productsSource.filter((product) => {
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

    return true;
  });

  let filtered = baseFiltered;

  if (normalizedQuery) {
    const exactNameMatches = baseFiltered.filter(
      (product) => product.name.trim().toLowerCase() === normalizedQuery,
    );

    if (exactNameMatches.length > 0) {
      filtered = exactNameMatches;
    } else {
      const nameOrSlugMatches = baseFiltered.filter((product) => {
        const nameLower = product.name.toLowerCase();
        const slugText = product.slug.replace(/-/g, ' ').toLowerCase();
        return (
          matchesText(nameLower, normalizedQuery, queryTokens) ||
          matchesText(slugText, normalizedQuery, queryTokens)
        );
      });

      if (nameOrSlugMatches.length > 0) {
        filtered = nameOrSlugMatches;
      } else {
        const taxonomyMatches = baseFiltered.filter((product) => {
          const taxonomyText = [product.category, product.subcategory ?? '', ...product.tags]
            .join(' ')
            .toLowerCase();
          return matchesText(taxonomyText, normalizedQuery, queryTokens);
        });

        if (taxonomyMatches.length > 0) {
          filtered = taxonomyMatches;
        } else {
          filtered = baseFiltered.filter((product) => {
            const detailText = [product.description, product.packSize, ...product.ingredients]
              .join(' ')
              .toLowerCase();
            return matchesText(detailText, normalizedQuery, queryTokens);
          });
        }
      }
    }
  }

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
