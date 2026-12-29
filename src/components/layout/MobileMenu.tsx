import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { SITE_CONFIG } from '../../config/site';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useCatalogue } from '../../context/CatalogueContext';
import { useWishlist } from '../../context/WishlistContext';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { formatINR } from '../../utils/formatCurrency';
import { SearchBar } from '../store/SearchBar';
import styles from './MobileMenu.module.css';

interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MobileMenu({ isOpen, onClose }: MobileMenuProps) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const { user } = useAuth();
  const { categories, queryProducts } = useCatalogue();
  const { totalItems } = useCart();
  const { wishlistCount } = useWishlist();

  const urlQuery = new URLSearchParams(location.search).get('q') ?? '';
  const trimmedQuery = query.trim();
  const drawerSearchResults = trimmedQuery
    ? queryProducts({ query: trimmedQuery, sort: 'featured' })
    : [];

  useEffect(() => {
    setQuery(location.pathname === '/shop' ? urlQuery : '');
  }, [location.pathname, urlQuery]);

  useFocusTrap(isOpen, drawerRef, onClose);

  if (!isOpen) return null;

  const handleSearchSubmit = (term: string) => {
    const trimmed = term.trim();
    onClose();
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
  };

  const handleClearSearch = () => {
    setQuery('');
    if (location.pathname === '/shop') {
      const next = new URLSearchParams(location.search);
      next.delete('q');
      const qs = next.toString();
      navigate(qs ? `/shop?${qs}` : '/shop', { replace: true });
    }
  };

  return (
    <div
      className={styles.backdrop}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="mobile-nav-drawer"
        ref={drawerRef}
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
      >
        <div className={styles.drawerHeader}>
          <div className={styles.drawerBrand}>
            <img
              src="/images/sss-brand-logo.jpg"
              alt=""
              className={styles.drawerBrandLogo}
              width={32}
              height={32}
              aria-hidden="true"
            />
            <span className={styles.drawerTitle}>{SITE_CONFIG.brandName}</span>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.drawerBody}>
          <SearchBar
            value={query}
            onChange={setQuery}
            onSubmit={handleSearchSubmit}
            onClear={handleClearSearch}
            label="Search products in menu"
            compact
          />

          {trimmedQuery && (
            <div className={styles.searchResultsBox} role="region" aria-label="Search results">
              {drawerSearchResults.length > 0 ? (
                <>
                  <div className={styles.linkList}>
                    {drawerSearchResults.slice(0, 5).map((product) => (
                      <Link
                        key={product.id}
                        to={`/product/${product.slug}`}
                        className={styles.link}
                        onClick={onClose}
                      >
                        <span className={styles.searchResultName}>{product.name}</span>
                        <span className={styles.searchResultPrice}>
                          {formatINR(product.price)}
                        </span>
                      </Link>
                    ))}
                  </div>
                  <Link
                    to={`/shop?q=${encodeURIComponent(trimmedQuery)}`}
                    className={styles.searchViewAll}
                    onClick={onClose}
                  >
                    View all {drawerSearchResults.length} results →
                  </Link>
                </>
              ) : (
                <p className={styles.searchEmpty}>No matching products found.</p>
              )}
            </div>
          )}

          <div className={styles.menuSection}>
            <p className={styles.groupTitle}>Shop</p>
            <nav aria-label="Mobile primary navigation" className={styles.linkList}>
              <Link
                to="/"
                className={`${styles.link} ${location.pathname === '/' ? styles.linkActive : ''}`}
                onClick={onClose}
              >
                Home
              </Link>
              <Link
                to="/shop"
                className={`${styles.link} ${location.pathname === '/shop' ? styles.linkActive : ''}`}
                onClick={onClose}
              >
                All Products
              </Link>
              {categories.map((cat) => (
                <Link
                  key={cat.slug}
                  to={`/category/${cat.slug}`}
                  className={`${styles.link} ${
                    location.pathname === `/category/${cat.slug}` ? styles.linkActive : ''
                  }`}
                  onClick={onClose}
                >
                  {cat.name}
                </Link>
              ))}
            </nav>
          </div>

          <div className={styles.menuSection}>
            <p className={styles.groupTitle}>Your Selection</p>
            <div className={styles.linkList}>
              <Link
                to="/cart"
                className={`${styles.link} ${location.pathname === '/cart' ? styles.linkActive : ''}`}
                onClick={onClose}
              >
                <span>Cart</span>
                <span className={styles.countPill}>{totalItems}</span>
              </Link>
              <Link
                to="/wishlist"
                className={`${styles.link} ${
                  location.pathname === '/wishlist' ? styles.linkActive : ''
                }`}
                onClick={onClose}
              >
                <span>Saved Wishlist</span>
                <span className={styles.countPill}>{wishlistCount}</span>
              </Link>
            </div>
          </div>

          <div className={styles.menuSection}>
            <p className={styles.groupTitle}>Customer Care</p>
            <div className={styles.linkList}>
              <Link
                to="/about"
                className={`${styles.link} ${location.pathname === '/about' ? styles.linkActive : ''}`}
                onClick={onClose}
              >
                About Us
              </Link>
              <Link
                to="/account"
                className={`${styles.link} ${location.pathname === '/account' ? styles.linkActive : ''}`}
                onClick={onClose}
              >
                Track Orders
              </Link>
              <Link
                to={user ? '/account' : '/login'}
                className={`${styles.link} ${location.pathname === '/login' ? styles.linkActive : ''}`}
                onClick={onClose}
              >
                {user
                  ? `My Account (${user.fullName.split(' ')[0]})`
                  : 'Login / Register'}
              </Link>
              <Link
                to="/faq"
                className={`${styles.link} ${location.pathname === '/faq' ? styles.linkActive : ''}`}
                onClick={onClose}
              >
                Storage &amp; FAQ
              </Link>
              <Link
                to="/contact"
                className={`${styles.link} ${location.pathname === '/contact' ? styles.linkActive : ''}`}
                onClick={onClose}
              >
                Help &amp; Contact
              </Link>
              <Link
                to="/policies"
                className={`${styles.link} ${location.pathname === '/policies' ? styles.linkActive : ''}`}
                onClick={onClose}
              >
                Shipping &amp; Policies
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
