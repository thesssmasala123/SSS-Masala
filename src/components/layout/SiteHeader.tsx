import {
  ChevronDown,
  FileText,
  Heart,
  HelpCircle,
  Menu,
  PackageSearch,
  PhoneCall,
  ShoppingBag,
  User,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useCatalogue } from '../../context/CatalogueContext';
import { useSiteSettings } from '../../context/SiteSettingsContext';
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
  const { user } = useAuth();
  const { categories, queryProducts } = useCatalogue();
  const { settings } = useSiteSettings();
  const { totalItems, subtotal, openDrawer } = useCart();
  const { wishlistCount } = useWishlist();

  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const [activeSearchTarget, setActiveSearchTarget] = useState<'desktop' | 'mobile' | null>(null);

  const urlQuery = new URLSearchParams(location.search).get('q') ?? '';
  const isShopRoute = location.pathname === '/shop';
  const trimmedSearch = searchValue.trim();
  const searchResults =
    trimmedSearch && !isShopRoute
      ? queryProducts({ query: trimmedSearch, sort: 'featured' })
      : [];
  const showLiveDropdown = Boolean(trimmedSearch) && !isShopRoute;

  useEffect(() => {
    setSearchValue(isShopRoute ? urlQuery : '');
    setActiveSearchTarget(null);
  }, [location.pathname, urlQuery, isShopRoute]);

  useEffect(() => {
    if (!activeSearchTarget) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const insideDesktop = desktopSearchRef.current?.contains(target) ?? false;
      const insideMobile = mobileSearchRef.current?.contains(target) ?? false;
      if (!insideDesktop && !insideMobile) {
        setActiveSearchTarget(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [activeSearchTarget]);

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

  const handleSearchChange = (term: string, target: 'desktop' | 'mobile' = 'desktop') => {
    setSearchValue(term);
    if (isShopRoute) {
      setActiveSearchTarget(null);
      syncShopQueryParam(term);
      return;
    }
    setActiveSearchTarget(term.trim() ? target : null);
  };

  const handleSearch = (term: string) => {
    const trimmed = term.trim();
    setActiveSearchTarget(null);
    if (trimmed) {
      trackEvent('search', { query: trimmed });
    }
    if (isShopRoute) {
      syncShopQueryParam(trimmed);
      return;
    }
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
  };

  const handleClearSearch = () => {
    setSearchValue('');
    setActiveSearchTarget(null);
    if (isShopRoute) {
      syncShopQueryParam('');
    }
  };

  const renderSearchDropdown = () => {
    if (!showLiveDropdown) return null;
    const previewItems = searchResults.slice(0, 6);
    const shopAllUrl = `/shop?q=${encodeURIComponent(trimmedSearch)}`;

    return (
      <div
        className={styles.searchResultsDropdown}
        role="region"
        aria-label="Live search results"
      >
        {previewItems.length > 0 ? (
          <>
            <div className={styles.searchResultsHeader}>
              <span>
                {searchResults.length === 1
                  ? '1 matching product'
                  : `${searchResults.length} matching products`}
              </span>
            </div>
            <div className={styles.searchResultsList}>
              {previewItems.map((product) => (
                <Link
                  key={product.id}
                  to={`/product/${product.slug}`}
                  className={styles.searchResultItem}
                  onClick={() => setActiveSearchTarget(null)}
                >
                  <img
                    src={product.image}
                    alt=""
                    aria-hidden="true"
                    className={styles.searchResultThumb}
                    width={44}
                    height={44}
                  />
                  <span className={styles.searchResultMeta}>
                    <span className={styles.searchResultTitle}>{product.name}</span>
                    <span className={styles.searchResultCategory}>{product.category}</span>
                  </span>
                  <span className={styles.searchResultPrice}>{formatINR(product.price)}</span>
                </Link>
              ))}
            </div>
            <Link
              to={shopAllUrl}
              className={styles.searchResultsFooter}
              onClick={() => {
                trackEvent('search', { query: trimmedSearch });
                setActiveSearchTarget(null);
              }}
            >
              View all {searchResults.length} {searchResults.length === 1 ? 'result' : 'results'} for “{trimmedSearch}” →
            </Link>
          </>
        ) : (
          <div className={styles.searchResultsEmpty}>
            <p className={styles.searchResultsEmptyText}>
              No matching products found for “{trimmedSearch}”.
            </p>
            <Link
              to="/shop"
              className={styles.searchResultsFooter}
              onClick={() => setActiveSearchTarget(null)}
            >
              Browse all products →
            </Link>
          </div>
        )}
      </div>
    );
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
              <span className={styles.brandLogoWrap}>
                <img
                  src="/images/sss-brand-logo.jpg"
                  alt=""
                  aria-hidden="true"
                  className={styles.brandMark}
                  width={56}
                  height={56}
                />
                <span className={styles.logoTmBadge} aria-hidden="true">
                  TM
                </span>
              </span>
              <span className={styles.brandText}>
                <span className={styles.brandNameRow}>
                  <span className={styles.brandName}>{settings.brandName}</span>
                  <span className={styles.brandTmSup} aria-hidden="true">
                    TM
                  </span>
                </span>
                <span className={styles.brandTag}>{settings.tagline}</span>
              </span>
            </Link>
          </div>

          <div
            ref={desktopSearchRef}
            className={styles.searchWrap}
            onFocus={() => {
              if (trimmedSearch && !isShopRoute) setActiveSearchTarget('desktop');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setActiveSearchTarget(null);
            }}
          >
            <SearchBar
              value={searchValue}
              onChange={(term) => handleSearchChange(term, 'desktop')}
              onSubmit={handleSearch}
              onClear={handleClearSearch}
              placeholder="Search Chilli Powder, Dosa Batter, Chicken Pickle..."
            />
            {activeSearchTarget === 'desktop' && renderSearchDropdown()}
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
              to={user ? '/account' : '/login'}
              className={styles.loginIconBtn}
              aria-label={user ? 'My Account' : 'Login'}
              title={user ? 'My Account' : 'Login'}
            >
              <User size={18} aria-hidden="true" />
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
          </div>
        </div>

        <div
          ref={mobileSearchRef}
          className={`container ${styles.mobileSearchBar}`}
          onFocus={() => {
            if (trimmedSearch && !isShopRoute) setActiveSearchTarget('mobile');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setActiveSearchTarget(null);
          }}
        >
          <SearchBar
            value={searchValue}
            onChange={(term) => handleSearchChange(term, 'mobile')}
            onSubmit={handleSearch}
            onClear={handleClearSearch}
            label="Search products on mobile"
            compact
          />
          {activeSearchTarget === 'mobile' && renderSearchDropdown()}
        </div>
      </header>

      <MobileMenu isOpen={isMobileOpen} onClose={() => setIsMobileOpen(false)} />
    </>
  );
}
