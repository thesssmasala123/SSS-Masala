import { SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { FilterDrawer } from '../components/store/FilterDrawer';
import { PageCartSection } from '../components/store/PageCartSection';
import { FilterSidebar } from '../components/store/FilterSidebar';
import { ProductGrid } from '../components/store/ProductGrid';
import { SearchBar } from '../components/store/SearchBar';
import { SortControl } from '../components/store/SortControl';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { useWishlist } from '../context/WishlistContext';
import { useCatalogue } from '../context/CatalogueContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { trackEvent } from '../services/analyticsService';
import type { PriceRangeKey, SortOption } from '../types/store';
import styles from './ShopPage.module.css';

const PAGE_SIZE = 12;

export function ShopPage() {
  usePageMeta({
    title: 'Shop All Spices, Masalas & Pickles',
    description:
      'Search, filter, and sort our sample Indian masala, spice powder, whole spice, pickle, and combo pack catalogue.',
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const { wishlistIds, wishlistCount } = useWishlist();
  const { products: allProducts, getCategoryBySlug, queryProducts } = useCatalogue();

  const query = searchParams.get('q') ?? '';
  const category = searchParams.get('category') ?? 'all';
  const priceRange = (searchParams.get('price') as PriceRangeKey) ?? 'all';
  const sort = (searchParams.get('sort') as SortOption) ?? 'featured';
  const onlySaved = searchParams.get('saved') === '1';

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, category, priceRange, sort, onlySaved]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all' || (key === 'sort' && value === 'featured')) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const resetAllFilters = () => {
    setSearchParams({}, { replace: true });
  };

  const products = useMemo(
    () =>
      queryProducts({
        query,
        category,
        priceRange,
        sort,
        onlyProductIds: onlySaved ? wishlistIds : undefined,
      }),
    [query, category, priceRange, sort, onlySaved, wishlistIds, queryProducts],
  );

  const visibleProducts = products.slice(0, visibleCount);
  const hasMore = visibleCount < products.length;
  const activeCategoryInfo = category !== 'all' ? getCategoryBySlug(category) : undefined;

  return (
    <>
      <div className="container section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Shop' }]} />

      <div className={styles.header}>
        <span className="section-eyebrow">Complete Pantry Catalogue</span>
        <h1 className={styles.title}>
          {onlySaved ? 'Saved Wishlist Items' : 'Shop All Products'}
        </h1>
        <p className={styles.subtitle}>
          Explore all {allProducts.length} kitchen staples across Spice Powders, Masalas &amp; Podis, Pastes &amp; Batters, and Pickles.
        </p>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <SearchBar
            value={query}
            onChange={(val) => updateParam('q', val)}
            onSubmit={(val) => {
              updateParam('q', val.trim());
              if (val.trim()) trackEvent('search', { query: val.trim() });
            }}
            onClear={() => updateParam('q', '')}
          />
        </div>

        <div className={styles.controlsRight}>
          <Button
            variant="secondary"
            size="sm"
            className={styles.mobileFilterBtn}
            onClick={() => setIsFilterDrawerOpen(true)}
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            Filters
          </Button>
          <SortControl value={sort} onChange={(nextSort) => updateParam('sort', nextSort)} />
        </div>
      </div>

      <div className={styles.layout}>
        <div className={styles.desktopSidebar}>
          <FilterSidebar
            selectedCategory={category}
            selectedPriceRange={priceRange}
            onlySaved={onlySaved}
            wishlistCount={wishlistCount}
            onCategoryChange={(slug) => updateParam('category', slug)}
            onPriceRangeChange={(range) => updateParam('price', range)}
            onSavedToggle={(checked) => updateParam('saved', checked ? '1' : '')}
            onReset={resetAllFilters}
          />
        </div>

        <div>
          <div className={styles.resultsMeta}>
            <span aria-live="polite">
              Showing {visibleProducts.length} of {products.length}{' '}
              {products.length === 1 ? 'product' : 'products'}
            </span>

            <div className={styles.activeChips}>
              {query && (
                <button
                  type="button"
                  className={styles.chip}
                  onClick={() => updateParam('q', '')}
                >
                  Search: &ldquo;{query}&rdquo; <X size={13} aria-hidden="true" />
                </button>
              )}
              {activeCategoryInfo && (
                <button
                  type="button"
                  className={styles.chip}
                  onClick={() => updateParam('category', 'all')}
                >
                  {activeCategoryInfo.name} <X size={13} aria-hidden="true" />
                </button>
              )}
              {priceRange !== 'all' && (
                <button
                  type="button"
                  className={styles.chip}
                  onClick={() => updateParam('price', 'all')}
                >
                  Price: {priceRange} <X size={13} aria-hidden="true" />
                </button>
              )}
              {onlySaved && (
                <button
                  type="button"
                  className={styles.chip}
                  onClick={() => updateParam('saved', '')}
                >
                  Wishlist Only <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {products.length === 0 ? (
            <EmptyState
              icon={<SearchX size={28} />}
              title="No matching products found"
              description={
                onlySaved && wishlistCount === 0
                  ? 'You have not saved any products to your wishlist yet. Tap the heart icon on any product to bookmark it.'
                  : 'Try adjusting your search term, category, or price filter to browse the sample catalogue.'
              }
              actions={
                <Button onClick={resetAllFilters}>Clear All Filters &amp; Search</Button>
              }
            />
          ) : (
            <>
              <ProductGrid products={visibleProducts} />
              {hasMore && (
                <div className={styles.loadMoreWrap}>
                  <Button
                    variant="secondary"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  >
                    Load More Products ({products.length - visibleProducts.length} remaining)
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <FilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        selectedCategory={category}
        selectedPriceRange={priceRange}
        onlySaved={onlySaved}
        wishlistCount={wishlistCount}
        resultCount={products.length}
        onCategoryChange={(slug) => updateParam('category', slug)}
        onPriceRangeChange={(range) => updateParam('price', range)}
        onSavedToggle={(checked) => updateParam('saved', checked ? '1' : '')}
        onReset={resetAllFilters}
      />
    </div>
      <PageCartSection />
    </>
  );
}
