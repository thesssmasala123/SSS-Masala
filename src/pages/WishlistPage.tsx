import { Heart, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { PageCartSection } from '../components/store/PageCartSection';
import { ProductGrid } from '../components/store/ProductGrid';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { useCatalogue } from '../context/CatalogueContext';
import { useWishlist } from '../context/WishlistContext';
import { usePageMeta } from '../hooks/usePageMeta';
import type { Product } from '../types/store';
import styles from './WishlistPage.module.css';

export function WishlistPage() {
  usePageMeta({
    title: 'Saved Wishlist',
    description:
      'View and manage your saved SSS Masala & Pickles spice powders, masalas, batters, and pickles.',
  });

  const { wishlistIds, clearWishlist } = useWishlist();
  const { products } = useCatalogue();

  const savedProducts = useMemo(() => {
    const byId = new Map(products.map((product) => [product.id, product]));
    return wishlistIds
      .map((id) => byId.get(id))
      .filter((product): product is Product => Boolean(product));
  }, [products, wishlistIds]);

  return (
    <>
      <div className="container section">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Wishlist' }]} />

        <div className={styles.header}>
          <div>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>Saved Wishlist</h1>
              {savedProducts.length > 0 && (
                <span className={`${styles.countBadge} tabular-nums`}>
                  {savedProducts.length} {savedProducts.length === 1 ? 'item' : 'items'}
                </span>
              )}
            </div>
            <p className={styles.subtitle}>
              Your saved spices, masalas, batters, and pickles ready whenever you want to add them
              to your cart.
            </p>
          </div>

          {savedProducts.length > 0 && (
            <div className={styles.actions}>
              <Button variant="ghost" size="sm" onClick={clearWishlist}>
                <Trash2 size={15} aria-hidden="true" />
                Clear Wishlist
              </Button>
            </div>
          )}
        </div>

        {savedProducts.length === 0 ? (
          <EmptyState
            icon={<Heart size={28} />}
            title="Your wishlist is empty"
            description="Tap the heart icon on any product to save your favourites here for quick ordering later."
            actions={<Button to="/shop">Explore Products</Button>}
          />
        ) : (
          <ProductGrid products={savedProducts} />
        )}
      </div>

      <PageCartSection />
    </>
  );
}
