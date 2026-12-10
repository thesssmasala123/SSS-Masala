import { KeyRound, ShieldCheck, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { FormField } from '../components/ui/FormField';
import { InlineMessage } from '../components/ui/InlineMessage';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePageMeta } from '../hooks/usePageMeta';
import styles from './LoginPage.module.css';

type AuthMode = 'login' | 'register' | 'setup-owner';

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, needsOwnerSetup, databaseConnected, login, register, setupInitialOwner } =
    useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectTo = searchParams.get('redirect') || '';
  const isSafeRedirect = redirectTo.startsWith('/') && !redirectTo.startsWith('//');
  const isAdminLoginTarget =
    isSafeRedirect && (redirectTo.startsWith('/admin') || redirectTo.startsWith('/manage'));

  usePageMeta({
    title:
      mode === 'setup-owner'
        ? 'Initialize Superadmin Account'
        : isAdminLoginTarget
          ? 'Superadmin Sign In — SSS Masala & Pickles'
          : mode === 'register'
            ? 'Create Account — SSS Masala & Pickles'
            : 'Sign In or Register — SSS Masala & Pickles',
    description: isAdminLoginTarget
      ? 'Sign in as Superadmin or Shop Staff to add products, edit prices & details, and manage customer orders.'
      : 'Sign in or create your SSS Masala & Pickles account to track orders and save delivery addresses.',
  });

  const navigateAfterAuth = (role: string) => {
    const canAccessAdmin = role === 'shop_staff' || role === 'admin';
    if (isSafeRedirect) {
      if (isAdminLoginTarget && !canAccessAdmin) {
        navigate('/account', { replace: true });
        return;
      }
      navigate(redirectTo, { replace: true });
      return;
    }
    navigate(canAccessAdmin ? '/admin' : '/account', {
      replace: true,
    });
  };

  if (user) {
    return (
      <div className="container section">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Account' }]} />
        <div className={styles.card} style={{ maxWidth: '520px', marginInline: 'auto' }}>
          <h1 className={styles.title}>Signed in as {user.fullName}</h1>
          <p style={{ color: 'var(--color-text-muted)' }}>
            Email: <strong>{user.email}</strong> • Role: <strong>{user.role}</strong>
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
            <Button to="/account">My Orders &amp; Profile</Button>
            {(user.role === 'shop_staff' || user.role === 'admin') && (
              <Button to="/admin" variant="secondary">
                Open Superadmin Console
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg('');
    setFieldErrors({});
    setIsSubmitting(true);

    const res =
      mode === 'login'
        ? await login(email, password, isAdminLoginTarget ? { portal: 'admin' } : undefined)
        : mode === 'register'
          ? await register({ fullName, email, password, phone })
          : await setupInitialOwner({ fullName, email, password, phone });

    setIsSubmitting(false);

    if (!res.ok || !res.user) {
      setErrorMsg(res.error ?? 'Could not complete request.');
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      return;
    }

    showToast(`Welcome, ${res.user.fullName}!`);
    navigateAfterAuth(res.user.role);
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg('');
    setFieldErrors({});
  };

  return (
    <div className="container section">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          {
            label:
              mode === 'setup-owner'
                ? 'Superadmin Setup'
                : mode === 'register'
                  ? 'Create Account'
                  : isAdminLoginTarget
                    ? 'Superadmin Sign In'
                    : 'Sign In / Register',
          },
        ]}
      />

      <div className={styles.wrap}>
        <div className={styles.card}>
          {!isAdminLoginTarget && mode !== 'setup-owner' && (
            <div className={styles.tabs} role="tablist" aria-label="Authentication options">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={`${styles.tabBtn} ${mode === 'login' ? styles.tabActive : ''}`}
                onClick={() => switchMode('login')}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={`${styles.tabBtn} ${mode === 'register' ? styles.tabActive : ''}`}
                onClick={() => switchMode('register')}
              >
                Create Account
              </button>
            </div>
          )}

          <div>
            <h1 className={styles.title}>
              {mode === 'login'
                ? 'Sign In to SSS Masala & Pickles'
                : mode === 'register'
                  ? 'Create Your Account'
                  : 'Initialize Superadmin Account'}
            </h1>
            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)', marginTop: 4 }}>
              {isAdminLoginTarget
                ? 'Sign in as Superadmin or Shop Staff to add products, edit prices & details, and track customer orders.'
                : mode === 'register'
                  ? 'Register to track your spice, batter & pickle orders and save delivery addresses.'
                  : 'Sign in to view your orders and saved addresses, or manage the store if authorized.'}
            </p>
          </div>

          {!databaseConnected && (
            <InlineMessage tone="warning" title="Database Offline">
              MongoDB Atlas is currently unreachable from the API server. Start the Express + MongoDB
              server (`npm run dev:full`) in your terminal with internet access to sign in or create
              accounts.
            </InlineMessage>
          )}

          {needsOwnerSetup && mode !== 'setup-owner' && (
            <div className={styles.ownerSetupCard}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                <ShieldCheck size={18} aria-hidden="true" />
                <span>First-Time Setup: No Store Owner Exists Yet</span>
              </div>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                Initialize the primary Owner (`admin`) login to manage bulk products, pack
                variants, orders, and staff permissions.
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setMode('setup-owner');
                  setErrorMsg('');
                  setFieldErrors({});
                }}
              >
                Create Initial Owner Account
              </Button>
            </div>
          )}

          {mode === 'setup-owner' && (
            <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                  setFieldErrors({});
                }}
              >
                Back to Superadmin Sign In
              </Button>
            </div>
          )}

          {errorMsg && (
            <InlineMessage tone="error" title="Authentication Error">
              {errorMsg}
            </InlineMessage>
          )}

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {mode !== 'login' && (
              <FormField
                id="auth-fullName"
                label="Full Name"
                required
                error={fieldErrors.fullName}
              >
                <input
                  id="auth-fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="e.g. Ananya Rao"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </FormField>
            )}

            <FormField id="auth-email" label="Email Address" required error={fieldErrors.email}>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FormField>

            {mode !== 'login' && (
              <FormField
                id="auth-phone"
                label="Phone Number (Optional)"
                error={fieldErrors.phone}
              >
                <input
                  id="auth-phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </FormField>
            )}

            <FormField
              id="auth-password"
              label="Password"
              required
              helperText={mode === 'login' ? undefined : 'Minimum 8 characters'}
              error={fieldErrors.password}
            >
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </FormField>

            <Button type="submit" size="lg" fullWidth disabled={isSubmitting}>
              {mode === 'login' ? (
                <>
                  <KeyRound size={17} aria-hidden="true" />
                  {isSubmitting ? 'Signing In...' : 'Sign In'}
                </>
              ) : mode === 'register' ? (
                <>
                  <UserPlus size={17} aria-hidden="true" />
                  {isSubmitting ? 'Creating Account...' : 'Create Account'}
                </>
              ) : (
                <>
                  <ShieldCheck size={17} aria-hidden="true" />
                  {isSubmitting ? 'Initializing Superadmin...' : 'Create Superadmin Account'}
                </>
              )}
            </Button>
          </form>
        </div>

        <aside
          className={styles.asideCard}
          aria-label={isAdminLoginTarget ? 'Superadmin store access overview' : 'Customer account benefits'}
        >
          {isAdminLoginTarget ? (
            <>
              <h2 className={styles.asideHeading}>Superadmin &amp; Store Control</h2>
              <p style={{ fontSize: 'var(--text-sm)', color: '#e4d7c9' }}>
                Secured with scrypt password hashing, httpOnly JWT cookies, and MongoDB Atlas:
              </p>

              <div className={styles.roleList}>
                <div className={styles.roleItem}>
                  <p className={styles.roleTitle}>Superadmin (`admin`)</p>
                  <p className={styles.roleDesc}>
                    Add new products, edit product names, prices, MRP &amp; pack variants, view
                    &amp; update customer orders, and manage staff roles from `/admin`.
                  </p>
                </div>
                <div className={styles.roleItem}>
                  <p className={styles.roleTitle}>Shop Staff (`shop_staff`)</p>
                  <p className={styles.roleDesc}>
                    Bulk upload new spices &amp; pickles, edit prices &amp; details, and confirm or
                    dispatch customer orders.
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              <h2 className={styles.asideHeading}>SSS Customer Account</h2>
              <p style={{ fontSize: 'var(--text-sm)', color: '#e4d7c9' }}>
                Enjoy faster ordering for freshly ground spice powders, podis, batters, and homemade
                pickles:
              </p>

              <div className={styles.roleList}>
                <div className={styles.roleItem}>
                  <p className={styles.roleTitle}>Track Your Orders</p>
                  <p className={styles.roleDesc}>
                    View order history, check dispatch status, and reorder kitchen staples in one
                    tap.
                  </p>
                </div>
                <div className={styles.roleItem}>
                  <p className={styles.roleTitle}>Saved Delivery Addresses</p>
                  <p className={styles.roleDesc}>
                    Save home or office delivery addresses across Telangana and India for quicker
                    Cash on Delivery checkout.
                  </p>
                </div>
              </div>

              <p style={{ fontSize: 'var(--text-xs)', color: '#d7c6b3', marginTop: 'var(--space-1)' }}>
                Store Owner or Staff?{' '}
                <Link
                  to="/admin"
                  style={{ color: 'var(--color-accent-gold-bright)', textDecoration: 'underline' }}
                >
                  Open Store Admin Portal →
                </Link>
              </p>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
