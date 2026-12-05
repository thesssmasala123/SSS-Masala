import { ShoppingBag, X } from 'lucide-react';
import { useRef } from 'react';
import { useCart } from '../../context/CartContext';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { formatINR } from '../../utils/formatCurrency';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { CartItem } from './CartItem';
import styles from './CartDrawer.module.css';

export function CartDrawer() {
  const drawerRef = useRef<HTMLDivElement>(null);
  const {
    items,
    totalItems,
    subtotal,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
  } = useCart();

  useFocusTrap(isDrawerOpen, drawerRef, closeDrawer);

  if (!isDrawerOpen) return null;

  return (
    <div
      className={styles.backdrop}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeDrawer();
      }}
    >
      <div
        ref={drawerRef}
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart drawer"
      >
        <div className={styles.header}>
          <h2 className={styles.title}>Your Cart ({totalItems})</h2>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={closeDrawer}
            aria-label="Close cart drawer"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.body}>
          {items.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag size={26} />}
              title="Your cart is empty"
              description="Explore our masalas, spice powders, whole spices, and pickles to try the demo cart."
              actions={
                <Button to="/shop" onClick={closeDrawer}>
                  Browse Shop
                </Button>
              }
            />
          ) : (
            items.map((item) => (
              <CartItem
                key={`${item.productId}-${item.variantLabel}`}
                item={item}
                compact
                onQuantityChange={(qty) =>
                  updateQuantity(item.productId, item.variantLabel, qty)
                }
                onRemove={() => removeItem(item.productId, item.variantLabel)}
                onNavigate={closeDrawer}
              />
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className={styles.footer}>
            <div className={styles.subtotalRow}>
              <span>Subtotal</span>
              <span className="tabular-nums">{formatINR(subtotal)}</span>
            </div>
            <div className={styles.actions}>
              <Button to="/cart" variant="secondary" onClick={closeDrawer}>
                View Cart
              </Button>
              <Button to="/checkout" onClick={closeDrawer}>
                Demo Checkout
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
