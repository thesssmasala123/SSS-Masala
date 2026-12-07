import { Heart, Menu, PlusCircle, ShoppingBag, User } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { SITE_CONFIG } from '../../config/site';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useCatalogue } from '../../context/CatalogueContext';
import { useWishlist } from '../../context/WishlistContext';
import { formatINR } from '../../utils/formatCurrency';
import { SearchBar } from '../store/SearchBar';
import { MobileMenu } from './MobileMenu';
import styles from './SiteHeader.module.css';

export function SiteHeader() {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const navigate = useNavigate();
  const { user, isStaffOrAdmin } = useAuth();
  const { categories } = useCatalogue();
  const { totalItems, subtotal, openDrawer } = useCart();
  const { wishlistCount } = useWishlist();

  const handleSearch = (term: string) => {
    const trimmed = term.trim();
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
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
              <span className={styles.brandMark} aria-hidden="true">
                S
              </span>
              <span className={styles.brandText}>
                <span className={styles.brandName}>{SITE_CONFIG.brandName}</span>
                <span className={styles.brandTag}>Masalas • Spices • Pickles</span>
              </span>
            </Link>
          </div>

          <div className={styles.searchWrap}>
            <SearchBar
              value={searchValue}
              onChange={setSearchValue}
              onSubmit={handleSearch}
              placeholder="Search Mirchi Powder, Dosa Batter, Chicken Pickle..."
            />
          </div>

          <div className={styles.actions}>
            <Link
              to={user ? '/account' : '/login'}
              className={styles.wishlistBtn}
              aria-label={user ? `Account profile for ${user.fullName}` : 'Sign in or create account'}
            >
              <User size={17} aria-hidden="true" />
              <span className={styles.hideMobile}>
                {user ? user.fullName.split(' ')[0] : 'Sign In'}
              </span>
            </Link>

            <Link
              to="/shop?saved=1"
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
          </div>
        </div>

        <div className={styles.categoryStrip}>
          <div className={`container ${styles.desktopNav}`}>
            <nav className={styles.navLinks} aria-label="Main navigation">
              <NavLink
                to="/shop"
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                }
              >
                Shop All
              </NavLink>
              {categories.map((cat) => (
                <NavLink
                  key={cat.slug}
                  to={`/category/${cat.slug}`}
                  className={({ isActive }) =>
                    `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                  }
                >
                  {cat.name}
                </NavLink>
              ))}
              <NavLink
                to="/about"
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                }
              >
                About
              </NavLink>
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
            onChange={setSearchValue}
            onSubmit={handleSearch}
            label="Search products on mobile"
            compact
          />
        </div>
      </header>

      <MobileMenu isOpen={isMobileOpen} onClose={() => setIsMobileOpen(false)} />
    </>
  );
}
