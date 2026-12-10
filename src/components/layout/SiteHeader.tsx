import {
  ChevronDown,
  FileText,
  Heart,
  HelpCircle,
  Menu,
  PackageSearch,
  PhoneCall,
  PlusCircle,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { SITE_CONFIG } from '../../config/site';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useCatalogue } from '../../context/CatalogueContext';
import { useWishlist } from '../../context/WishlistContext';
import { trackEvent } from '../../services/analyticsService';
import { formatINR } from '../../utils/formatCurrency';
import { SearchBar } from '../store/SearchBar';
import { MobileMenu } from './MobileMenu';
import styles from './SiteHeader.module.css';

const SUPPORT_LINKS = [
  {
    to: '/account',
    label: 'Track Orders',
    hint: 'Order status & history',
    icon: PackageSearch,
  },
  {
    to: '/faq',
    label: 'Storage & FAQ',
    hint: 'Shelf life & spice care',
    icon: HelpCircle,
  },
  {
    to: '/contact',
    label: 'Help & Contact',
    hint: 'Reach our Kadapa team',
    icon: PhoneCall,
  },
  {
    to: '/policies',
    label: 'Shipping & Policies',
    hint: 'Delivery & store terms',
    icon: FileText,
  },
] as const;

export function SiteHeader() {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const supportMenuRef = useRef<HTMLDivElement>(null);
  const supportTriggerRef = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isStaffOrAdmin } = useAuth();
  const { categories } = useCatalogue();
  const { totalItems, subtotal, openDrawer } = useCart();
  const { wishlistCount } = useWishlist();

  const urlQuery = new URLSearchParams(location.search).get('q') ?? '';

  useEffect(() => {
    setSearchValue(location.pathname === '/shop' ? urlQuery : '');
  }, [location.pathname, urlQuery]);

  useEffect(() => {
    setIsSupportOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!isSupportOpen) return;

    const handleOutside = (event: MouseEvent) => {
      if (supportMenuRef.current && !supportMenuRef.current.contains(event.target as Node)) {
        setIsSupportOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSupportOpen(false);
        supportTriggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isSupportOpen]);

  const isSupportActive = SUPPORT_LINKS.some((item) =>
    location.pathname.startsWith(item.to),
  );

  const syncShopQueryParam = (term: string) => {
    const next = new URLSearchParams(location.search);
    if (term) {
      next.set('q', term);
    } else {
      next.delete('q');
    }
    const qs = next.toString();
    navigate(qs ? `/shop?${qs}` : '/shop', { replace: true });
  };

  const handleSearchChange = (term: string) => {
    setSearchValue(term);
    if (location.pathname === '/shop') {
      syncShopQueryParam(term);
    }
  };

  const handleSearch = (term: string) => {
    const trimmed = term.trim();
    if (trimmed) {
      trackEvent('search', { query: trimmed });
    }
    if (location.pathname === '/shop') {
      syncShopQueryParam(trimmed);
      return;
    }
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
  };

  const handleClearSearch = () => {
    setSearchValue('');
    if (location.pathname === '/shop') {
      syncShopQueryParam('');
    }
  };

  return (
    <>
      <header className={styles.header}>
        <div className={`container ${styles.topRow}`}>
          <div className={styles.leftGroup}>
            <button
              type="button"
              className={styles.menuBtn}
              aria-expanded={isMobileOpen}
              aria-controls="mobile-nav-drawer"
              aria-label="Open navigation menu"
              onClick={() => setIsMobileOpen(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </button>

            <Link to="/" className={styles.brand}>
              <img
                src="/images/sss-brand-logo.jpg"
                alt=""
                aria-hidden="true"
                className={styles.brandMark}
                width={50}
                height={50}
              />
              <span className={styles.brandText}>
                <span className={styles.brandName}>{SITE_CONFIG.brandName}</span>
                <span className={styles.brandTag}>Masalas • Spices • Pickles</span>
              </span>
            </Link>
          </div>

          <div className={styles.searchWrap}>
            <SearchBar
              value={searchValue}
              onChange={handleSearchChange}
              onSubmit={handleSearch}
              onClear={handleClearSearch}
              placeholder="Search Chilli Powder, Dosa Batter, Chicken Pickle..."
            />
          </div>

          <div className={styles.actions}>
            <Link
              to="/wishlist"
              className={styles.wishlistBtn}
              aria-label={`Saved wishlist (${wishlistCount} items)`}
              title="Saved Wishlist"
            >
              <Heart size={18} aria-hidden="true" />
              <span className={styles.hideMobile}>Wishlist</span>
              {wishlistCount > 0 && (
                <span className={`${styles.wishlistBadge} tabular-nums`}>
                  {wishlistCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              className={styles.cartBtn}
              onClick={openDrawer}
              aria-label={`Open cart (${totalItems} items)`}
            >
              <ShoppingBag size={18} aria-hidden="true" />
              <span className={styles.cartLabel}>Cart</span>
              {subtotal > 0 && (
                <span className={`${styles.hideMobile} tabular-nums`}>
                  • {formatINR(subtotal)}
                </span>
              )}
              <span className={`${styles.cartCount} tabular-nums`}>{totalItems}</span>
            </button>

            <Link
              to={isStaffOrAdmin ? '/admin' : '/login?redirect=%2Fadmin'}
              className={styles.superadminBtn}
              aria-label={isStaffOrAdmin ? 'Open Superadmin Console' : 'Superadmin Login'}
              title={
                isStaffOrAdmin
                  ? `Superadmin Console (${user?.fullName ?? 'Admin'})`
                  : 'Superadmin Login'
              }
            >
              <ShieldCheck size={17} aria-hidden="true" />
              <span className={styles.hideMobile}>Superadmin</span>
            </Link>
          </div>
        </div>

        <div className={styles.categoryStrip}>
          <div className={`container ${styles.desktopNav}`}>
            <nav className={styles.navLinks} aria-label="Main navigation">
              {[
                { to: '/shop', label: 'Shop All' },
                ...categories.map((cat) => ({
                  to: `/category/${cat.slug}`,
                  label: cat.name,
                })),
                { to: '/about', label: 'About Us' },
              ].map((item, idx) => (
                <span key={item.to} className={styles.navItem}>
                  {idx > 0 && (
                    <span className={styles.navDot} aria-hidden="true">
                      •
                    </span>
                  )}
                  <NavLink
                    to={item.to}
                    className={({ isActive }) =>
                      `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                    }
                  >
                    {item.label}
                  </NavLink>
                </span>
              ))}

              <span className={styles.navItem}>
                <span className={styles.navDot} aria-hidden="true">
                  •
                </span>
                <div ref={supportMenuRef} className={styles.dropdownWrap}>
                  <button
                    ref={supportTriggerRef}
                    type="button"
                    className={`${styles.navLink} ${styles.dropdownTrigger} ${
                      isSupportOpen || isSupportActive ? styles.navLinkActive : ''
                    }`}
                    aria-haspopup="menu"
                    aria-expanded={isSupportOpen}
                    onClick={() => setIsSupportOpen((prev) => !prev)}
                  >
                    <span>Customer Care</span>
                    <ChevronDown
                      size={14}
                      className={`${styles.dropdownChevron} ${
                        isSupportOpen ? styles.dropdownChevronOpen : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isSupportOpen && (
                    <div
                      role="menu"
                      aria-label="Customer Care links"
                      className={styles.dropdownMenu}
                    >
                      {SUPPORT_LINKS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.to}
                            to={item.to}
                            role="menuitem"
                            className={styles.dropdownItem}
                            onClick={() => setIsSupportOpen(false)}
                          >
                            <span className={styles.dropdownItemIcon} aria-hidden="true">
                              <Icon size={16} />
                            </span>
                            <span className={styles.dropdownItemBody}>
                              <span className={styles.dropdownItemTitle}>{item.label}</span>
                              <span className={styles.dropdownItemHint}>{item.hint}</span>
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              </span>
            </nav>

            {isStaffOrAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `${styles.adminNavPill} ${isActive ? styles.adminNavPillActive : ''}`
                }
              >
                <PlusCircle size={15} aria-hidden="true" />
                <span>Shop Manager</span>
              </NavLink>
            )}
          </div>
        </div>

        <div className={`container ${styles.mobileSearchBar}`}>
          <SearchBar
            value={searchValue}
            onChange={handleSearchChange}
            onSubmit={handleSearch}
            onClear={handleClearSearch}
            label="Search products on mobile"
            compact
          />
        </div>
      </header>

      <MobileMenu isOpen={isMobileOpen} onClose={() => setIsMobileOpen(false)} />
    </>
  );
}
