import { ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { Button } from '../ui/Button';
import { CartItem } from './CartItem';
import { CartSummary } from './CartSummary';
import styles from './PageCartSection.module.css';

export function PageCartSection() {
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

  return (
    <section
      id="page-cart"
      className={styles.section}
      aria-labelledby="page-cart-heading"
    >
      <div className="container">
        <div className={styles.header}>
          <h2 id="page-cart-heading" className={styles.title}>
            <ShoppingBag size={26} className={styles.titleIcon} aria-hidden="true" />
            <span>Your Cart ({totalItems})</span>
          </h2>

          {items.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearCart}>
              <Trash2 size={15} aria-hidden="true" />
              Clear Cart
            </Button>
          )}
        </div>

        {items.length === 0 ? (
          <div className={styles.emptyCard}>
            <p className={styles.emptyText}>
              Your cart is currently empty — tap <strong>Add to Cart</strong> on any product above to see your added items here.
            </p>
            <Button to="/shop" variant="secondary" size="sm">
              Browse Full Shop
            </Button>
          </div>
        ) : (
          <div className={styles.layout}>
            <div className={styles.list}>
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
            />
          </div>
        )}
      </div>
    </section>
  );
}
