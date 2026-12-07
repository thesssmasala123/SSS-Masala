import { KeyRound, ShieldCheck, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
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
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, needsOwnerSetup, databaseConnected, login, register, setupInitialOwner } =
    useAuth();

  const initialMode: AuthMode = pathname === '/register' ? 'register' : 'login';
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectTo = searchParams.get('redirect') || '';

  usePageMeta({
    title: mode === 'register' ? 'Create Account' : 'Sign In — SSS Masala & Pickles',
    description:
      'Sign in to track your spice & pickle orders, save Indian delivery addresses, or access Staff & Owner inventory tools.',
  });

  const navigateAfterAuth = (role: string) => {
    if (redirectTo && redirectTo.startsWith('/')) {
      navigate(redirectTo, { replace: true });
      return;
    }
    navigate(role === 'shop_staff' || role === 'admin' ? '/admin' : '/account', {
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
                Open Shop Manager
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
        ? await login(email, password)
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

  return (
    <div className="container section">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: mode === 'register' ? 'Register' : 'Sign In' },
        ]}
      />

      <div className={styles.wrap}>
        <div className={styles.card}>
          <div>
            <h1 className={styles.title}>
              {mode === 'login'
                ? 'Sign In to SSS Masala & Pickles'
                : mode === 'register'
                  ? 'Create Customer Account'
                  : 'Initialize Store Owner Account'}
            </h1>
            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)', marginTop: 4 }}>
              Access saved addresses, live order tracking, and role-protected store operations.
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

          <div className={styles.tabs} role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`${styles.tabBtn} ${mode === 'login' ? styles.tabActive : ''}`}
              onClick={() => {
                setMode('login');
                setErrorMsg('');
                setFieldErrors({});
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`${styles.tabBtn} ${mode === 'register' ? styles.tabActive : ''}`}
              onClick={() => {
                setMode('register');
                setErrorMsg('');
                setFieldErrors({});
              }}
            >
              Customer Sign Up
            </button>
          </div>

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
                  {isSubmitting ? 'Creating Account...' : 'Create Customer Account'}
                </>
              ) : (
                <>
                  <ShieldCheck size={17} aria-hidden="true" />
                  {isSubmitting ? 'Initializing Owner...' : 'Create Store Owner Account'}
                </>
              )}
            </Button>
          </form>
        </div>

        <aside className={styles.asideCard} aria-label="Role access overview">
          <h2 className={styles.asideHeading}>Role-Based Store Access</h2>
          <p style={{ fontSize: 'var(--text-sm)', color: '#e4d7c9' }}>
            Secured with scrypt password hashing, httpOnly JWT cookies, and MongoDB Atlas indexes:
          </p>

          <div className={styles.roleList}>
            <div className={styles.roleItem}>
              <p className={styles.roleTitle}>Customer (`customer`)</p>
              <p className={styles.roleDesc}>
                Place COD or Enquiry orders, save delivery PIN addresses, and track order progress
                live in `/account`.
              </p>
            </div>
            <div className={styles.roleItem}>
              <p className={styles.roleTitle}>Shop Staff (`shop_staff`)</p>
              <p className={styles.roleDesc}>
                Bulk upload new spices &amp; pickles, import CSV sheets, manage pack variants, and
                confirm or dispatch customer orders.
              </p>
            </div>
            <div className={styles.roleItem}>
              <p className={styles.roleTitle}>Store Owner (`admin`)</p>
              <p className={styles.roleDesc}>
                Full inventory control, product deletion, and staff role administration from
                `/admin`.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
