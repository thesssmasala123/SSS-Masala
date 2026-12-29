import {
  CalendarClock,
  Check,
  Clock,
  LogOut,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { FormField } from '../components/ui/FormField';
import { InlineMessage } from '../components/ui/InlineMessage';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useCatalogue } from '../context/CatalogueContext';
import { useToast } from '../context/ToastContext';
import { usePageMeta } from '../hooks/usePageMeta';
import type { OrderRecord, SavedAddress } from '../types/store';
import { formatINR } from '../utils/formatCurrency';
import {
  formatDateTimeIST,
  formatExpectedDelivery,
  formatStepTime,
} from '../utils/formatOrderTiming';
import styles from './AccountPage.module.css';

const ORDER_TRACKING_STEPS = [
  { key: 'received', label: 'Received', hint: 'Order placed & saved' },
  { key: 'confirmed', label: 'Confirmed', hint: 'Accepted by store' },
  { key: 'packed', label: 'Packed', hint: 'Packed fresh & sealed' },
  { key: 'dispatched', label: 'Dispatched', hint: 'Out for delivery' },
  { key: 'delivered', label: 'Delivered', hint: 'Delivered to you' },
] as const;

export function AccountPage() {
  usePageMeta({
    title: 'My Account & Order History',
    description:
      'View your placed Cash on Delivery & Enquiry orders, manage saved delivery addresses, and reorder pantry favourites.',
    noIndex: true,
  });

  const navigate = useNavigate();
  const { user, isStaffOrAdmin, logout, updateProfile } = useAuth();
  const { addItem } = useCart();
  const { products } = useCatalogue();
  const { showToast } = useToast();

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');

  // Add Delivery Address form state
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('Telangana');
  const [addrPin, setAddrPin] = useState('');
  const [addrError, setAddrError] = useState('');

  const loadMyOrders = useCallback(async (silent = false) => {
    if (!silent) {
      setOrdersLoading(true);
      setOrdersError('');
    }
    try {
      const res = await fetch('/api/orders/my', {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error('Could not load order history from database.');
      }
      const json = (await res.json()) as { orders?: OrderRecord[] };
      setOrders(Array.isArray(json.orders) ? json.orders : []);
    } catch (err) {
      if (!silent) {
        setOrdersError(err instanceof Error ? err.message : 'Unable to load orders.');
      }
    } finally {
      if (!silent) {
        setOrdersLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadMyOrders();
    const timer = window.setInterval(() => {
      void loadMyOrders(true);
    }, 15000);
    const onFocus = () => {
      void loadMyOrders(true);
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [loadMyOrders]);

  if (!user) return null;

  const handleLogout = async () => {
    await logout();
    showToast('Signed out cleanly.', { tone: 'info' });
    navigate('/');
  };

  const handleReorder = (order: OrderRecord) => {
    for (const item of order.items) {
      const product = products.find((p) => p.id === item.productId);
      if (!product) continue;
      addItem(product, {
        variantLabel: item.variantLabel,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
      });
    }
  };

  const handleSaveAddress = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAddrError('');
    if (addrStreet.trim().length < 6 || addrCity.trim().length < 2 || !/^[1-9][0-9]{5}$/.test(addrPin.trim())) {
      setAddrError('Enter a valid street address, city, state, and 6-digit Indian PIN code.');
      return;
    }

    const newAddress: SavedAddress = {
      id: `ADDR-${Date.now().toString().slice(-6)}`,
      label: addrLabel.trim() || 'Home',
      fullName: user.fullName,
      ...(user.phone ? { phone: user.phone } : {}),
      address: addrStreet.trim(),
      city: addrCity.trim(),
      state: addrState.trim() || 'Telangana',
      postalCode: addrPin.trim(),
    };

    const res = await updateProfile({
      savedAddresses: [...(user.savedAddresses ?? []), newAddress],
    });
    if (!res.ok) {
      setAddrError(res.error ?? 'Could not save address.');
      return;
    }

    setShowAddressForm(false);
    setAddrStreet('');
    setAddrCity('');
    setAddrPin('');
    showToast('Saved delivery address to your account.');
  };

  const handleDeleteAddress = async (addrId: string) => {
    const next = (user.savedAddresses ?? []).filter((a) => a.id !== addrId);
    const res = await updateProfile({ savedAddresses: next });
    if (res.ok) {
      showToast('Removed saved address.', { tone: 'info' });
    }
  };

  return (
    <div className={`container section ${styles.accountPage}`}>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'My Account' }]} />

      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>{user.fullName}</h1>
          <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
            {user.email}
            {user.phone ? ` • ${user.phone}` : ''}
          </p>
          <span className={styles.rolePill}>Role: {user.role.replace('_', ' ')}</span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          {isStaffOrAdmin && (
            <Button to="/admin">
              <Shield size={16} aria-hidden="true" />
              Open Store Admin
            </Button>
          )}
          <Button variant="secondary" onClick={handleLogout}>
            <LogOut size={16} aria-hidden="true" />
            Sign Out
          </Button>
        </div>
      </div>

      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="my-orders-heading">
          <div className={styles.sectionHeaderRow}>
            <div>
              <h2 id="my-orders-heading" className={styles.sectionHeading}>
                <Package size={18} aria-hidden="true" />
                <span>My Orders ({orders.length})</span>
              </h2>
              <p className={styles.sectionSubtext}>
                Track each order and its items from confirmation through delivery.
              </p>
            </div>
            <div className={styles.ordersActions}>
              <Button type="button" variant="secondary" size="sm" onClick={() => void loadMyOrders()}>
                <RefreshCw size={14} aria-hidden="true" />
                Refresh Status
              </Button>
              <Button to="/shop" variant="secondary" size="sm">
                Browse Store
              </Button>
            </div>
          </div>

          {ordersLoading ? (
            <p className={styles.mutedText}>Loading your orders...</p>
          ) : ordersError ? (
            <InlineMessage tone="error" title="Could not load orders">
              {ordersError}
            </InlineMessage>
          ) : orders.length === 0 ? (
            <p className={styles.mutedText}>
              You have not placed any orders yet. Add spice powders, podis, batters, or pickles to
              get started.
            </p>
          ) : (
            orders.map((order) => {
              const currentStatus = order.status ?? 'received';
              const activeStepIdx = ORDER_TRACKING_STEPS.findIndex((s) => s.key === currentStatus);

              return (
                <article key={order.referenceId} className={styles.orderCard}>
                  <div className={styles.orderTop}>
                    <div className={styles.orderTitleGroup}>
                      <strong className={`tabular-nums ${styles.orderRef}`}>{order.referenceId}</strong>
                      <p className={styles.orderMeta}>
                        {order.paymentMethod === 'enquiry' ? 'Order Enquiry' : 'Cash on Delivery'}
                      </p>
                    </div>
                    <span
                      className={`${styles.statusBadge} ${
                        currentStatus === 'cancelled'
                          ? styles.statusCancelled
                          : currentStatus === 'delivered'
                            ? styles.statusDelivered
                            : ''
                      }`}
                    >
                      {currentStatus}
                    </span>
                  </div>

                  <div className={styles.timingSummaryGrid} aria-label="Order timing details">
                    <div className={styles.timingCell}>
                      <span className={styles.timingCellLabel}>
                        <Clock size={12} aria-hidden="true" /> Order Placed
                      </span>
                      <strong className={styles.timingCellValue}>
                        {formatDateTimeIST(order.createdAt)}
                      </strong>
                    </div>

                    <div
                      className={`${styles.timingCell} ${
                        currentStatus === 'delivered'
                          ? styles.timingCellDelivered
                          : order.expectedDeliveryDate && currentStatus !== 'cancelled'
                            ? styles.timingCellHighlight
                            : ''
                      }`}
                    >
                      <span className={styles.timingCellLabel}>
                        <CalendarClock size={12} aria-hidden="true" />{' '}
                        {currentStatus === 'delivered' ? 'Delivered On' : 'Expected Delivery'}
                      </span>
                      <strong className={styles.timingCellValue}>
                        {currentStatus === 'cancelled'
                          ? 'Order Cancelled'
                          : currentStatus === 'delivered'
                            ? formatDateTimeIST(
                                order.statusHistory?.delivered ??
                                  order.updatedAt ??
                                  order.createdAt,
                              )
                            : order.expectedDeliveryDate
                              ? formatExpectedDelivery(
                                  order.expectedDeliveryDate,
                                  order.expectedDeliveryTime,
                                )
                              : 'Scheduling in progress'}
                      </strong>
                    </div>

                    <div className={styles.timingCell}>
                      <span className={styles.timingCellLabel}>
                        <RefreshCw size={12} aria-hidden="true" /> Last Updated
                      </span>
                      <strong className={styles.timingCellValue}>
                        {formatDateTimeIST(order.updatedAt ?? order.createdAt)}
                      </strong>
                    </div>
                  </div>

                  {currentStatus !== 'cancelled' && (
                    <ol
                      className={styles.trackStepper}
                      aria-label={`Order ${order.referenceId} tracking progress`}
                    >
                      {ORDER_TRACKING_STEPS.map((step, idx) => {
                        const isDone = activeStepIdx >= 0 && idx < activeStepIdx;
                        const isCurrent = idx === activeStepIdx;
                        const isCompletedOrCurrent = activeStepIdx >= 0 && idx <= activeStepIdx;
                        const stepTimestamp =
                          order.statusHistory?.[step.key] ??
                          (step.key === 'received'
                            ? order.createdAt
                            : isCurrent
                              ? order.updatedAt
                              : undefined);
                        return (
                          <li
                            key={step.key}
                            className={`${styles.trackStep} ${
                              isDone ? styles.trackStepDone : ''
                            } ${isCurrent ? styles.trackStepCurrent : ''} ${
                              idx < activeStepIdx ? styles.trackLineDone : ''
                            }`}
                          >
                            <span className={styles.trackDotWrap} aria-hidden="true">
                              <span className={styles.trackDot}>
                                {isCompletedOrCurrent && <Check size={11} strokeWidth={3} />}
                              </span>
                            </span>
                            <div className={styles.trackTextCol}>
                              <div className={styles.trackHeadingRow}>
                                <span className={styles.trackLabel}>{step.label}</span>
                                {isCompletedOrCurrent && stepTimestamp && (
                                  <span className={styles.trackTimestamp}>
                                    {formatStepTime(stepTimestamp)}
                                  </span>
                                )}
                              </div>
                              <span className={styles.trackHint}>{step.hint}</span>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  )}

                  <ul className={styles.orderItemsBox}>
                    {order.items.map((item) => (
                      <li
                        key={`${item.productId}-${item.variantLabel}`}
                        className={styles.orderItemRow}
                      >
                        <div className={styles.orderItemInfo}>
                          <Link to={`/product/${item.slug}`} className={styles.orderItemLink}>
                            {item.name}
                          </Link>
                          <span className={styles.orderItemMeta}>
                            {item.variantLabel} × {item.quantity}
                          </span>
                        </div>
                        <span className={`tabular-nums ${styles.orderItemPrice}`}>
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className={styles.deliveryBox}>
                    <MapPin size={14} aria-hidden="true" className={styles.deliveryIcon} />
                    <p className={styles.deliveryText}>
                      <strong>Deliver to:</strong> {order.customer.address}, {order.customer.city},{' '}
                      {order.customer.state} — {order.customer.postalCode}
                      {order.customer.phone ? ` • Ph: ${order.customer.phone}` : ''}
                    </p>
                  </div>

                  <div className={styles.orderFooter}>
                    <div className={styles.orderTotalWrap}>
                      <span className={styles.orderTotalLabel}>Order Total</span>
                      <strong className={`tabular-nums ${styles.orderTotalValue}`}>
                        {formatINR(order.totalEstimate)}
                      </strong>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => handleReorder(order)}>
                      <RotateCcw size={14} aria-hidden="true" /> Reorder
                    </Button>
                  </div>
                </article>
              );
            })
          )}
        </section>

        <section className={styles.card} aria-labelledby="saved-addresses-heading">
          <div className={styles.sectionHeaderRow}>
            <h2 id="saved-addresses-heading" className={styles.sectionHeading}>
              <MapPin size={18} aria-hidden="true" />
              <span>Saved Addresses</span>
            </h2>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowAddressForm((prev) => !prev)}
            >
              <Plus size={14} aria-hidden="true" />
              {showAddressForm ? 'Cancel' : 'Add Address'}
            </Button>
          </div>

          {(user.savedAddresses ?? []).length === 0 ? (
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
              Save an Indian delivery address for faster Cash on Delivery &amp; Enquiry checkout.
            </p>
          ) : (
            user.savedAddresses.map((addr) => (
              <div key={addr.id} className={styles.addrCard}>
                <div style={{ fontSize: 'var(--text-sm)' }}>
                  <strong>{addr.label}</strong>
                  <p>{addr.address}</p>
                  <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)' }}>
                    {addr.city}, {addr.state} — {addr.postalCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(addr.id)}
                  aria-label={`Delete ${addr.label} address`}
                  style={{
                    background: 'transparent',
                    border: 0,
                    color: 'var(--color-error)',
                    padding: 4,
                  }}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            ))
          )}

          {showAddressForm && (
            <form className={styles.addrForm} onSubmit={handleSaveAddress}>
              {addrError && (
                <InlineMessage tone="error" title="Check Address">
                  {addrError}
                </InlineMessage>
              )}
              <FormField id="addr-label" label="Address Label">
                <input
                  id="addr-label"
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Home / Office"
                />
              </FormField>
              <FormField id="addr-street" label="Street Address" required>
                <input
                  id="addr-street"
                  value={addrStreet}
                  onChange={(e) => setAddrStreet(e.target.value)}
                  placeholder="House / Flat No., Road, Colony"
                />
              </FormField>
              <div className={styles.row2}>
                <FormField id="addr-city" label="City" required>
                  <input
                    id="addr-city"
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    placeholder="Hyderabad"
                  />
                </FormField>
                <FormField id="addr-pin" label="PIN Code" required>
                  <input
                    id="addr-pin"
                    value={addrPin}
                    onChange={(e) => setAddrPin(e.target.value)}
                    placeholder="500033"
                    maxLength={6}
                  />
                </FormField>
              </div>
              <FormField id="addr-state" label="State" required>
                <input
                  id="addr-state"
                  value={addrState}
                  onChange={(e) => setAddrState(e.target.value)}
                />
              </FormField>
              <Button type="submit" size="sm">
                Save Delivery Address
              </Button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
