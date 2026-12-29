import { ShoppingBag, Trash2 } from 'lucide-react';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { CartItem } from '../components/store/CartItem';
import { CartSummary } from '../components/store/CartSummary';
import { ProductGrid } from '../components/store/ProductGrid';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { InlineMessage } from '../components/ui/InlineMessage';
import { useCart } from '../context/CartContext';
import { useCatalogue } from '../context/CatalogueContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { useWishlist } from '../context/WishlistContext';
import { usePageMeta } from '../hooks/usePageMeta';
import styles from './CartPage.module.css';

export function CartPage() {
  usePageMeta({
    title: 'Shopping Cart',
    description:
      'Review selected spices, masalas, batters, and pickles in your shopping cart before checkout.',
    noIndex: true,
  });

  const {
    items,
    totalItems,
    subtotal,
    shippingEstimate,
    totalEstimate,
    freeShippingRemaining,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const { wishlistIds } = useWishlist();
  const { settings } = useSiteSettings();
  const { getProductsByIds } = useCatalogue();
  const savedProducts = getProductsByIds(wishlistIds);

  return (
    <div className="container section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Cart' }]} />

      <div className={styles.header}>
        <h1 className={styles.title}>Shopping Cart ({totalItems})</h1>
        {items.length > 0 && (
          <Button variant="ghost" size="sm" onClick={clearCart}>
            <Trash2 size={15} aria-hidden="true" />
            Clear Cart
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag size={28} />}
          title="Your cart is currently empty"
          description="Browse our spice powders, masalas & podis, fresh batters, and pickles to add items."
          actions={
            <>
              <Button to="/shop">Shop All Products</Button>
              <Button to="/category/pickles" variant="secondary">
                Explore Pickles
              </Button>
            </>
          }
        />
      ) : (
        <div className={styles.layout}>
          <div className={styles.list}>
            <InlineMessage tone="info" title="Your Cart Summary">
              {settings.demoNoticeShort} Cart items stay saved in your browser while you browse.
            </InlineMessage>

            {items.map((item) => (
              <CartItem
                key={`${item.productId}-${item.variantLabel}`}
                item={item}
                onQuantityChange={(qty) =>
                  updateQuantity(item.productId, item.variantLabel, qty)
                }
                onRemove={() => removeItem(item.productId, item.variantLabel)}
              />
            ))}
          </div>

          <CartSummary
            totalItems={totalItems}
            subtotal={subtotal}
            shippingEstimate={shippingEstimate}
            totalEstimate={totalEstimate}
            freeShippingRemaining={freeShippingRemaining}
            items={items}
          />
        </div>
      )}

      {savedProducts.length > 0 && (
        <section className={styles.wishlistSection} aria-labelledby="saved-cart-heading">
          <div className="section-header">
            <h2 id="saved-cart-heading" className="section-title">
              From Your Saved Wishlist
            </h2>
            <Button to="/wishlist" variant="ghost">
              View All Saved
            </Button>
          </div>
          <ProductGrid products={savedProducts.slice(0, 4)} />
        </section>
      )}
    </div>
  );
}
