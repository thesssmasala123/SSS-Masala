import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { formatINR } from '../../utils/formatCurrency';
import { Button } from '../ui/Button';
import { CartItem } from './CartItem';
import { CartSummary } from './CartSummary';
import styles from './PageCartSection.module.css';

interface PageCartSectionProps {
  variant?: 'full' | 'sidebar';
}

export function PageCartSection({ variant = 'full' }: PageCartSectionProps) {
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

  if (variant === 'sidebar') {
    return (
      <aside
        id="page-cart"
        className={styles.sidebarCard}
        aria-labelledby="page-cart-heading"
      >
        <div className={styles.sidebarHeader}>
          <h2 id="page-cart-heading" className={styles.sidebarTitle}>
            <ShoppingBag size={18} aria-hidden="true" />
            <span>Your Cart ({totalItems})</span>
          </h2>
          {items.length > 0 && (
            <button
              type="button"
              className={styles.sidebarClearBtn}
              onClick={clearCart}
            >
              Clear
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className={styles.sidebarEmpty}>
            <span className={styles.sidebarEmptyIcon} aria-hidden="true">
              <ShoppingBag size={22} />
            </span>
            <p style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>
              No items added yet
            </p>
            <p className={styles.emptyText}>
              Click <strong>Add to Cart</strong> on any product to see your order list and total here.
            </p>
          </div>
        ) : (
          <>
            <ul className={styles.sidebarList}>
              {items.map((item) => (
                <li
                  key={`${item.productId}-${item.variantLabel}`}
                  className={styles.sidebarItem}
                >
                  <Link to={`/product/${item.slug}`}>
                    <img
                      src={item.image}
                      alt={item.name}
                      className={styles.sidebarThumb}
                      width={54}
                      height={44}
                    />
                  </Link>
                  <div className={styles.sidebarItemMain}>
                    <div className={styles.sidebarItemTop}>
                      <div>
                        <Link
                          to={`/product/${item.slug}`}
                          className={styles.sidebarItemName}
                        >
                          {item.name}
                        </Link>
                        <p className={styles.sidebarItemMeta}>
                          {item.variantLabel} • {formatINR(item.unitPrice)}
                        </p>
                      </div>
                      <span className={`${styles.sidebarItemPrice} tabular-nums`}>
                        {formatINR(item.unitPrice * item.quantity)}
                      </span>
                    </div>

                    <div className={styles.sidebarItemBottom}>
                      <div className={styles.miniStepper}>
                        <button
                          type="button"
                          className={styles.miniStepBtn}
                          onClick={() =>
                            updateQuantity(
                              item.productId,
                              item.variantLabel,
                              item.quantity - 1,
                            )
                          }
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          <Minus size={12} aria-hidden="true" />
                        </button>
                        <span className={`${styles.miniStepVal} tabular-nums`}>
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          className={styles.miniStepBtn}
                          onClick={() =>
                            updateQuantity(
                              item.productId,
                              item.variantLabel,
                              item.quantity + 1,
                            )
                          }
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          <Plus size={12} aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        className={styles.miniRemoveBtn}
                        onClick={() => removeItem(item.productId, item.variantLabel)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className={styles.sidebarSummary}>
              <div className={styles.sumLine}>
                <span>Subtotal ({totalItems} items)</span>
                <span className="tabular-nums">{formatINR(subtotal)}</span>
              </div>
              <div className={styles.sumLine}>
                <span>Shipping estimate</span>
                <span className="tabular-nums">
                  {shippingEstimate === 0 ? 'Free' : formatINR(shippingEstimate)}
                </span>
              </div>
              <div className={styles.sumTotal}>
                <span>Order Total</span>
                <span className="tabular-nums">{formatINR(totalEstimate)}</span>
              </div>

              <div className={styles.sidebarActions}>
                <Button to="/cart" variant="secondary" size="sm">
                  View Cart
                </Button>
                <Button to="/checkout" size="sm">
                  Order Now
                </Button>
              </div>
            </div>
          </>
        )}
      </aside>
    );
  }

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
