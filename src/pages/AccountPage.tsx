import { LogOut, MapPin, Package, Plus, RefreshCw, RotateCcw, Shield, Trash2 } from 'lucide-react';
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
import styles from './AccountPage.module.css';

const ORDER_TRACKING_STEPS = [
  { key: 'received', label: 'Received' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'packed', label: 'Packed' },
  { key: 'dispatched', label: 'Dispatched' },
  { key: 'delivered', label: 'Delivered' },
] as const;

export function AccountPage() {
  usePageMeta({
    title: 'My Account & Order History',
    description:
      'View your placed Cash on Delivery & Enquiry orders, manage saved delivery addresses, and reorder pantry favourites.',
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

  const loadMyOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const res = await fetch('/api/orders/my', { credentials: 'include' });
      if (!res.ok) {
        throw new Error('Could not load order history from database.');
      }
      const json = (await res.json()) as { orders?: OrderRecord[] };
      setOrders(Array.isArray(json.orders) ? json.orders : []);
    } catch (err) {
      setOrdersError(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMyOrders();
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
    <div className="container section">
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            <div>
              <h2 id="my-orders-heading" style={{ fontSize: 'var(--text-xl)' }}>
                <Package
                  size={18}
                  aria-hidden="true"
                  style={{ display: 'inline', marginRight: 8, verticalAlign: '-3px' }}
                />
                My Orders ({orders.length})
              </h2>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: 2 }}>
                Track each order and its items from confirmation through delivery.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <Button type="button" variant="secondary" size="sm" onClick={() => void loadMyOrders()}>
                <RefreshCw size={14} aria-hidden="true" />
                Refresh Status
              </Button>
              <Button to="/shop" variant="ghost" size="sm">
                Browse Store
              </Button>
            </div>
          </div>

          {ordersLoading ? (
            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
              Loading your orders...
            </p>
          ) : ordersError ? (
            <InlineMessage tone="error" title="Could not load orders">
              {ordersError}
            </InlineMessage>
          ) : orders.length === 0 ? (
            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
              You have not placed any orders yet. Add spice powders, podis, batters, or pickles to
              get started.
            </p>
          ) : (
            orders.map((order) => {
              const currentStatus = order.status ?? 'received';
              const activeStepIdx = ORDER_TRACKING_STEPS.findIndex((s) => s.key === currentStatus);

              return (
                <div key={order.referenceId} className={styles.orderCard}>
                  <div className={styles.orderTop}>
                    <div>
                      <strong className="tabular-nums">{order.referenceId}</strong>
                      <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                        {new Date(order.createdAt).toLocaleString()} •{' '}
                        {order.paymentMethod === 'enquiry' ? 'Order Enquiry' : 'Cash on Delivery'}
                      </p>
                    </div>
                    <span
                      className={`${styles.statusBadge} ${
                        currentStatus === 'cancelled' ? styles.statusCancelled : ''
                      }`}
                    >
                      {currentStatus}
                    </span>
                  </div>

                  {currentStatus !== 'cancelled' && (
                    <ol className={styles.trackStepper} aria-label={`Order ${order.referenceId} tracking progress`}>
                      {ORDER_TRACKING_STEPS.map((step, idx) => {
                        const isDone = activeStepIdx >= 0 && idx <= activeStepIdx;
                        const isCurrent = idx === activeStepIdx;
                        return (
                          <li
                            key={step.key}
                            className={`${styles.trackStep} ${isDone ? styles.trackStepDone : ''} ${
                              isCurrent ? styles.trackStepCurrent : ''
                            }`}
                          >
                            <span className={styles.trackDot} aria-hidden="true" />
                            <span className={styles.trackLabel}>{step.label}</span>
                          </li>
                        );
                      })}
                    </ol>
                  )}

                  <ul style={{ fontSize: 'var(--text-sm)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {order.items.map((item) => (
                      <li
                        key={`${item.productId}-${item.variantLabel}`}
                        style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-2)' }}
                      >
                        <Link
                          to={`/product/${item.slug}`}
                          style={{ color: 'var(--color-text)', textDecoration: 'underline' }}
                        >
                          {item.name} ({item.variantLabel}) × {item.quantity}
                        </Link>
                        <span className="tabular-nums">
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', margin: 0 }}>
                    Deliver to: {order.customer.address}, {order.customer.city},{' '}
                    {order.customer.state} — {order.customer.postalCode}
                  </p>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderTop: '1px solid var(--color-border)',
                      paddingTop: 'var(--space-2)',
                    }}
                  >
                    <strong className="tabular-nums">Total: {formatINR(order.totalEstimate)}</strong>
                    <Button variant="secondary" size="sm" onClick={() => handleReorder(order)}>
                      <RotateCcw size={14} aria-hidden="true" /> Reorder
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </section>

        <section className={styles.card} aria-labelledby="saved-addresses-heading">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 id="saved-addresses-heading" style={{ fontSize: 'var(--text-xl)' }}>
              <MapPin
                size={18}
                aria-hidden="true"
                style={{ display: 'inline', marginRight: 8, verticalAlign: '-3px' }}
              />
              Saved Addresses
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
