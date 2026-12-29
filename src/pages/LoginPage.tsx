import { Eye, EyeOff, ShieldCheck, ShoppingBag } from 'lucide-react';
import { useState, type FormEvent, type MouseEvent as ReactMouseEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Masala3DScene, type MascotMood } from '../components/auth/Masala3DScene';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { InlineMessage } from '../components/ui/InlineMessage';
import { useAuth } from '../context/AuthContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { useToast } from '../context/ToastContext';
import { usePageMeta } from '../hooks/usePageMeta';
import styles from './LoginPage.module.css';

type AuthMode = 'login' | 'register' | 'setup-owner';

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { settings } = useSiteSettings();
  const { user, needsOwnerSetup, databaseConnected, login, register, setupInitialOwner, logout } =
    useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldsUnlocked, setFieldsUnlocked] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [showHelpNote, setShowHelpNote] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [focusedField, setFocusedField] = useState<'fullName' | 'email' | 'phone' | 'password' | null>(null);

  const redirectTo = searchParams.get('redirect') || '';
  const isSafeRedirect = redirectTo.startsWith('/') && !redirectTo.startsWith('//');
  const isAdminLoginTarget =
    isSafeRedirect && (redirectTo.startsWith('/admin') || redirectTo.startsWith('/manage'));
  const isCheckoutRedirect =
    isSafeRedirect &&
    (redirectTo.startsWith('/checkout') || redirectTo.startsWith('/order-confirmation'));

  usePageMeta({
    title:
      mode === 'setup-owner'
        ? 'Initialize Superadmin Account'
        : mode === 'register'
          ? 'Create Account — THE SSS MASALA & KIRANA'
          : 'Welcome Back — Sign In or Register',
    description:
      'Sign in or create a THE SSS MASALA & KIRANA account to track your orders and save delivery addresses.',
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
    const roleLabel =
      user.role === 'admin'
        ? 'Superadmin'
        : user.role === 'shop_staff'
          ? 'Shop Staff'
          : 'Customer';
    return (
      <div className={styles.pageStage}>
        <div className={styles.breadcrumbsWrap}>
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Account' }]} />
        </div>
        <div className={styles.signedInCard}>
          <span className={styles.signedInBadge}>Already Signed In</span>
          <h1 className={styles.signedInTitle}>Signed in as {user.fullName}</h1>
          <p className={styles.signedInMeta}>
            Email: <strong>{user.email}</strong> &middot; Role: <strong>{roleLabel}</strong>
          </p>
          <div className={styles.signedInActions}>
            <Button to="/account">My Orders &amp; Profile</Button>
            {(user.role === 'shop_staff' || user.role === 'admin') && (
              <Button to="/admin" variant="secondary">
                Open Store Admin
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() => void logout()}
            >
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg('');
    setFieldErrors({});
    setShowHelpNote(false);
    setFocusedField(null);
    setShowPassword(false);
    setFieldsUnlocked(false);
    setEmail('');
    setPassword('');
  };

  const handleStageMouseMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const normX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const normY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setPointer({
      x: Math.max(-1, Math.min(1, normX)),
      y: Math.max(-1, Math.min(1, normY)),
    });
  };

  const mascotMood: MascotMood = isSubmitting
    ? 'success'
    : focusedField === 'password'
      ? 'privacy'
      : errorMsg
        ? 'error'
        : focusedField === 'email' || focusedField === 'fullName' || focusedField === 'phone'
          ? 'looking'
          : 'idle';

  const cardTiltStyle = {
    transform: `rotateX(${(-pointer.y * 2.4).toFixed(2)}deg) rotateY(${(pointer.x * 2.8).toFixed(2)}deg)`,
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg('');
    setFieldErrors({});
    setIsSubmitting(true);

    const formData = new FormData(e.currentTarget);
    const submittedFullName = String(formData.get('fullName') ?? fullName);
    const submittedEmail = String(formData.get('auth_identifier') ?? email);
    const submittedPhone = String(formData.get('phone') ?? phone);
    const submittedPassword = String(formData.get('auth_passkey') ?? password);

    const res =
      mode === 'login'
        ? await login(
            submittedEmail,
            submittedPassword,
            isAdminLoginTarget ? { portal: 'admin' } : undefined,
          )
        : mode === 'register'
          ? await register({
              fullName: submittedFullName,
              email: submittedEmail,
              password: submittedPassword,
              phone: submittedPhone,
            })
          : await setupInitialOwner({
              fullName: submittedFullName,
              email: submittedEmail,
              password: submittedPassword,
              phone: submittedPhone,
            });

    setIsSubmitting(false);

    if (!res.ok || !res.user) {
      setErrorMsg(res.error ?? 'Could not complete request.');
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      return;
    }

    showToast(`Welcome, ${res.user.fullName}!`);
    navigateAfterAuth(res.user.role);
  };

  const mediaLines =
    mode === 'register'
      ? ['HOMEMADE PICKLES.', 'FRESHLY CRAFTED.']
      : ['PURE SPICES.', 'MASALAS & PODIS.'];

  return (
    <div
      className={styles.pageStage}
      onMouseMove={handleStageMouseMove}
      onMouseLeave={() => setPointer({ x: 0, y: 0 })}
    >
      <div className={styles.breadcrumbsWrap}>
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            {
              label:
                mode === 'setup-owner'
                  ? 'Superadmin Setup'
                  : mode === 'register'
                    ? 'Sign Up'
                    : 'Sign In',
            },
          ]}
        />
      </div>

      <div className={styles.cardStage}>
        <section
          className={styles.splitCard}
          style={cardTiltStyle}
          aria-label="Account authentication"
        >
          <div className={styles.mediaFrame}>
            <Masala3DScene
              pointerX={pointer.x}
              pointerY={pointer.y}
              mood={mascotMood}
              lines={mediaLines}
            />
          </div>

          <div key={mode} className={`${styles.formPanel} ${styles.formModeAnimate}`}>
            <div className={styles.formInner}>
            <div className={styles.brandHeader}>
              <span className={styles.brandLogoWrap}>
                <img
                  src="/images/sss-brand-logo.jpg"
                  alt=""
                  aria-hidden="true"
                  className={styles.brandMark}
                />
                <span className={styles.logoTmBadge} aria-hidden="true">
                  TM
                </span>
              </span>
              <span className={styles.brandWordmarkRow}>
                <span className={styles.brandWordmark}>{settings.brandName}</span>
                <span className={styles.brandTmBadge} aria-hidden="true">
                  TM
                </span>
              </span>
            </div>

            <div className={styles.titleBlock}>
              <h1 className={styles.title}>
                {mode === 'login'
                  ? 'Welcome Back'
                  : mode === 'register'
                    ? 'Create Account'
                    : 'Owner Setup'}
              </h1>
              <p className={styles.subtitle}>
                {mode === 'register'
                  ? 'Enter your details below to register and track your spice & pickle orders'
                  : mode === 'setup-owner'
                    ? 'Initialize the primary Store Owner account for full admin control'
                    : 'Enter your email and password to access your account'}
              </p>
            </div>

            {isCheckoutRedirect && mode !== 'setup-owner' && (
              <InlineMessage tone="info" title="Login or Sign Up Required to Place Order">
                Please sign in or{' '}
                <button
                  type="button"
                  className={styles.switchLink}
                  style={{ marginLeft: 0 }}
                  onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
                >
                  {mode === 'login' ? 'create a new account' : 'sign in to an existing account'}
                </button>{' '}
                to complete checkout and track your items.
              </InlineMessage>
            )}

            {!databaseConnected && (
              <InlineMessage tone="warning" title="Database Offline">
                MongoDB Atlas is unreachable from the API server. Start `npm run dev:full` to sign
                in or create accounts.
              </InlineMessage>
            )}

            {needsOwnerSetup && mode !== 'setup-owner' && (
              <div className={styles.ownerSetupCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.8rem' }}>
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>First-Time Setup Required</span>
                </div>
                <p style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)', margin: 0 }}>
                  No Store Owner account exists yet. Initialize the primary Owner login now.
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => switchMode('setup-owner')}
                >
                  Create Initial Owner Account
                </Button>
              </div>
            )}

            {mode === 'setup-owner' && (
              <div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => switchMode('login')}
                >
                  Back to Sign In
                </Button>
              </div>
            )}

            {errorMsg && (
              <InlineMessage tone="error" title="Authentication Error">
                {errorMsg}
              </InlineMessage>
            )}

            <form className={styles.form} onSubmit={handleSubmit} autoComplete="off" noValidate>
              {mode !== 'login' && (
                <div className={styles.twoColFields}>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="auth-fullName" className={styles.fieldLabel}>
                      Full Name
                    </label>
                    <input
                      id="auth-fullName"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      placeholder="Full name"
                      className={`${styles.softInput} ${fieldErrors.fullName ? styles.softInputError : ''}`}
                      value={fullName}
                      onFocus={() => setFocusedField('fullName')}
                      onBlur={() => setFocusedField(null)}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                    {fieldErrors.fullName && (
                      <span className={styles.fieldError}>{fieldErrors.fullName}</span>
                    )}
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="auth-phone" className={styles.fieldLabel}>
                      Phone (Optional)
                    </label>
                    <input
                      id="auth-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="10-digit mobile"
                      className={`${styles.softInput} ${fieldErrors.phone ? styles.softInputError : ''}`}
                      value={phone}
                      onFocus={() => setFocusedField('phone')}
                      onBlur={() => setFocusedField(null)}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                    {fieldErrors.phone && (
                      <span className={styles.fieldError}>{fieldErrors.phone}</span>
                    )}
                  </div>
                </div>
              )}

              <div className={styles.fieldGroup}>
                <label htmlFor="auth-email" className={styles.fieldLabel}>
                  Email
                </label>
                <input
                  id="auth-email"
                  name="auth_identifier"
                  type="email"
                  autoComplete="off"
                  readOnly={!fieldsUnlocked}
                  placeholder="Enter your email"
                  className={`${styles.softInput} ${fieldErrors.email ? styles.softInputError : ''}`}
                  value={email}
                  onMouseDown={() => setFieldsUnlocked(true)}
                  onFocus={() => {
                    setFieldsUnlocked(true);
                    setFocusedField('email');
                  }}
                  onBlur={() => setFocusedField(null)}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {fieldErrors.email && (
                  <span className={styles.fieldError}>{fieldErrors.email}</span>
                )}
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="auth-password" className={styles.fieldLabel}>
                  Password
                </label>
                <div className={styles.passwordWrap}>
                  <input
                    id="auth-password"
                    name="auth_passkey"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    readOnly={!fieldsUnlocked}
                    placeholder="Enter your password"
                    className={`${styles.softInput} ${styles.passwordInput} ${fieldErrors.password ? styles.softInputError : ''}`}
                    value={password}
                    onMouseDown={() => setFieldsUnlocked(true)}
                    onFocus={() => {
                      setFieldsUnlocked(true);
                      setFocusedField('password');
                    }}
                    onBlur={() => setFocusedField(null)}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className={styles.eyeBtn}
                    aria-label={showPassword ? 'Hide entered characters' : 'Show entered characters'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? (
                      <EyeOff size={17} aria-hidden="true" />
                    ) : (
                      <Eye size={17} aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <span className={styles.fieldError}>{fieldErrors.password}</span>
                )}
              </div>

              {mode === 'login' && (
                <div className={styles.optionsRow}>
                  <label className={styles.rememberLabel}>
                    <input
                      type="checkbox"
                      className={styles.rememberCheckbox}
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Remember me</span>
                  </label>

                  <button
                    type="button"
                    className={styles.forgotBtn}
                    onClick={() => setShowHelpNote((prev) => !prev)}
                  >
                    Forgot Password
                  </button>
                </div>
              )}

              {showHelpNote && (
                <div className={styles.helpBox}>
                  Need help resetting your password? Contact store support at{' '}
                  <Link to="/contact" style={{ fontWeight: 700, textDecoration: 'underline' }}>
                    Customer Support
                  </Link>{' '}
                  or call {settings.contact.phone}.
                </div>
              )}

              <button type="submit" className={styles.primaryCta} disabled={isSubmitting}>
                {mode === 'login'
                  ? isSubmitting
                    ? 'Signing In...'
                    : 'Sign In'
                  : mode === 'register'
                    ? isSubmitting
                      ? 'Creating Account...'
                      : 'Sign Up'
                    : isSubmitting
                      ? 'Initializing Superadmin...'
                      : 'Create Superadmin Account'}
              </button>

              <Link to="/shop" className={styles.secondaryCta}>
                <ShoppingBag size={15} aria-hidden="true" />
                <span>Browse Store as Guest</span>
              </Link>
            </form>

            {!isAdminLoginTarget && mode !== 'setup-owner' && (
              <div className={styles.switchRow}>
                {mode === 'login' ? (
                  <>
                    Don&apos;t have an account?
                    <button
                      type="button"
                      className={styles.switchLink}
                      onClick={() => switchMode('register')}
                    >
                      Sign up
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?
                    <button
                      type="button"
                      className={styles.switchLink}
                      onClick={() => switchMode('login')}
                    >
                      Sign in
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        </section>
      </div>
    </div>
  );
}
