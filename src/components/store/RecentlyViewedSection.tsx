import { useMemo, useState } from 'react';
import { useCatalogue } from '../../context/CatalogueContext';
import {
  clearRecentlyViewed,
  loadRecentlyViewedIds,
} from '../../services/recentlyViewedStorage';
import type { Product } from '../../types/store';
import { Button } from '../ui/Button';
import { ProductGrid } from './ProductGrid';

interface RecentlyViewedSectionProps {
  excludeProductId?: string;
  viewedIds?: string[];
  onClear?: () => void;
  limit?: number;
  className?: string;
}

export function RecentlyViewedSection({
  excludeProductId,
  viewedIds,
  onClear,
  limit = 4,
  className,
}: RecentlyViewedSectionProps) {
  const { products } = useCatalogue();
  const [fallbackIds, setFallbackIds] = useState<string[]>(() => loadRecentlyViewedIds());

  const activeIds = viewedIds ?? fallbackIds;

  const recentProducts = useMemo(() => {
    const byId = new Map(products.map((item) => [item.id, item]));
    return activeIds
      .filter((id) => id !== excludeProductId)
      .map((id) => byId.get(id))
      .filter((item): item is Product => Boolean(item))
      .slice(0, limit);
  }, [activeIds, excludeProductId, limit, products]);

  if (recentProducts.length === 0) {
    return null;
  }

  const handleClear = () => {
    clearRecentlyViewed();
    setFallbackIds([]);
    onClear?.();
  };

  return (
    <section className={className} aria-labelledby="recently-viewed-heading">
      <div className="section-header">
        <h2 id="recently-viewed-heading" className="section-title">
          Recently Viewed Products
        </h2>
        <Button variant="ghost" onClick={handleClear}>
          Clear History
        </Button>
      </div>
      <ProductGrid products={recentProducts} mobileHorizontal />
    </section>
  );
}
