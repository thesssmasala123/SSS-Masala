import {
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { formatINR } from '../../utils/formatCurrency';
import { Button } from '../ui/Button';
import { CartItem } from './CartItem';
import { CartSummary } from './CartSummary';
import styles from './PageCartSection.module.css';

interface PageCartSectionProps {
  variant?: 'bar' | 'full';
}

export function PageCartSection({ variant = 'bar' }: PageCartSectionProps) {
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
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    if (items.length === 0) {
      setIsExpanded(false);
    }
  }, [items.length]);

  if (variant === 'bar') {
    return (
      <section
        id="page-cart"
        className={styles.barDock}
        aria-labelledby="page-cart-heading"
      >
        {isExpanded && items.length > 0 && (
          <div id="downside-cart-tray" className={styles.barTray}>
            <div className="container">
              <div className={styles.barTrayHeader}>
                <div>
                  <p className={styles.barTrayHeading}>
                    Added Products ({totalItems} {totalItems === 1 ? 'item' : 'items'})
                  </p>
                  <div className={`${styles.barTrayMeta} tabular-nums`}>
                    <span>Subtotal: {formatINR(subtotal)}</span>
                    <span>•</span>
                    <span>
                      Shipping:{' '}
                      {shippingEstimate === 0 ? 'Free' : formatINR(shippingEstimate)}
                    </span>
                    {freeShippingRemaining > 0 && (
                      <>
                        <span>•</span>
                        <span>
                          Add {formatINR(freeShippingRemaining)} more for free shipping
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <button
                    type="button"
                    className={styles.barTrayClearBtn}
                    onClick={clearCart}
                  >
                    Clear Cart
                  </button>
                  <button
                    type="button"
                    className={styles.barExpandBtn}
                    onClick={() => setIsExpanded(false)}
                    aria-label="Hide cart items tray"
                  >
                    Hide <ChevronDown size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <ul className={styles.barTrayList}>
                {items.map((item) => (
                  <li
                    key={`${item.productId}-${item.variantLabel}`}
                    className={styles.barTrayItem}
                  >
                    <Link to={`/product/${item.slug}`}>
                      <img
                        src={item.image}
                        alt={item.name}
                        className={styles.barThumb}
                        width={50}
                        height={42}
                      />
                    </Link>

                    <div className={styles.barTrayInfo}>
                      <Link
                        to={`/product/${item.slug}`}
                        className={styles.barTrayName}
                      >
                        {item.name}
                      </Link>
                      <p className={styles.barTraySub}>
                        {item.variantLabel} • {formatINR(item.unitPrice)} each
                      </p>
                    </div>

                    <div className={styles.barTrayControls}>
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

                      <span className={`${styles.barTrayPrice} tabular-nums`}>
                        {formatINR(item.unitPrice * item.quantity)}
                      </span>

                      <button
                        type="button"
                        className={styles.barRemoveIconBtn}
                        onClick={() => removeItem(item.productId, item.variantLabel)}
                        aria-label={`Remove ${item.name} (${item.variantLabel}) from cart`}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className={`container ${styles.barMain}`}>
          {items.length === 0 ? (
            <div className={styles.barEmptyRow}>
              <div className={styles.barEmptyLeft}>
                <h2 id="page-cart-heading" className={styles.barTitleEmpty}>
                  <ShoppingBag size={18} className={styles.titleIcon} aria-hidden="true" />
                  <span>Your Cart (0)</span>
                </h2>
                <span className={styles.barHintText}>
                  Tap <strong>Add to Cart</strong> on any product above to see your added items and order summary here.
                </span>
              </div>
              <span className={`${styles.barZeroPill} tabular-nums`}>0 items • ₹0</span>
            </div>
          ) : (
            <div className={styles.barActiveRow}>
              <div className={styles.barLeftSection}>
                <h2 id="page-cart-heading" className={styles.barHeadingPill}>
                  <ShoppingBag size={16} aria-hidden="true" />
                  <span>Your Cart ({totalItems})</span>
                </h2>

                <div
                  className={styles.barChipsScroll}
                  aria-label="Added products in your cart"
                >
                  {items.map((item) => (
                    <div
                      key={`${item.productId}-${item.variantLabel}`}
                      className={styles.barItemChip}
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        className={styles.barChipImg}
                        width={26}
                        height={26}
                      />
                      <span className={styles.barChipName}>{item.name}</span>
                      <span className={styles.barChipPack}>
                        ({item.variantLabel}) ×{item.quantity}
                      </span>
                      <span className={`${styles.barChipPrice} tabular-nums`}>
                        {formatINR(item.unitPrice * item.quantity)}
                      </span>
                      <button
                        type="button"
                        className={styles.barChipRemove}
                        onClick={() => removeItem(item.productId, item.variantLabel)}
                        aria-label={`Remove ${item.name} from cart`}
                      >
                        <X size={12} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.barRightSection}>
                <div className={styles.barTotals}>
                  <span className={`${styles.barTotalValue} tabular-nums`}>
                    Order Total: {formatINR(totalEstimate)}
                  </span>
                  <span className={`${styles.barTotalSub} tabular-nums`}>
                    Subtotal {formatINR(subtotal)} •{' '}
                    {shippingEstimate === 0
                      ? 'Free shipping'
                      : `+${formatINR(shippingEstimate)} shipping`}
                  </span>
                </div>

                <button
                  type="button"
                  className={styles.barExpandBtn}
                  onClick={() => setIsExpanded((prev) => !prev)}
                  aria-expanded={isExpanded}
                  aria-controls="downside-cart-tray"
                >
                  <span>{isExpanded ? 'Hide Items' : `Items (${items.length})`}</span>
                  {isExpanded ? (
                    <ChevronDown size={14} aria-hidden="true" />
                  ) : (
                    <ChevronUp size={14} aria-hidden="true" />
                  )}
                </button>

                <div className={styles.barBtnGroup}>
                  <Button to="/cart" variant="secondary" size="sm">
                    View Cart
                  </Button>
                  <Button to="/checkout" size="sm">
                    Order Now
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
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
