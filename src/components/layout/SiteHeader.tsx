import { Heart, Menu, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { SITE_CONFIG } from '../../config/site';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { SearchBar } from '../store/SearchBar';
import { MobileMenu } from './MobileMenu';
import styles from './SiteHeader.module.css';

export function SiteHeader() {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const navigate = useNavigate();
  const { totalItems, openDrawer } = useCart();
  const { wishlistCount } = useWishlist();

  const handleSearch = (term: string) => {
    const trimmed = term.trim();
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
  };

  return (
    <>
      <header className={styles.header}>
        <div className={`container ${styles.inner}`}>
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
                <span className={styles.brandTag}>Spice &amp; Pickle Pantry</span>
              </span>
            </Link>
          </div>

          <nav className={styles.desktopNav} aria-label="Main navigation">
            <NavLink
              to="/shop"
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
              }
            >
              Shop
            </NavLink>
            <NavLink
              to="/category/masalas"
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
              }
            >
              Masalas
            </NavLink>
            <NavLink
              to="/category/pickles"
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
              }
            >
              Pickles
            </NavLink>
            <NavLink
              to="/about"
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
              }
            >
              About
            </NavLink>
            <NavLink
              to="/faq"
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
              }
            >
              FAQ
            </NavLink>
          </nav>

          <div className={styles.searchWrap}>
            <SearchBar
              value={searchValue}
              onChange={setSearchValue}
              onSubmit={handleSearch}
              compact
            />
          </div>

          <div className={styles.actions}>
            <Link
              to="/shop?saved=1"
              className={styles.iconAction}
              aria-label={`Saved wishlist (${wishlistCount} items)`}
              title="Saved Wishlist"
            >
              <Heart size={18} aria-hidden="true" />
              {wishlistCount > 0 && (
                <span className={`${styles.badge} ${styles.wishlistBadge} tabular-nums`}>
                  {wishlistCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              className={styles.iconAction}
              onClick={openDrawer}
              aria-label={`Open cart (${totalItems} items)`}
            >
              <ShoppingBag size={18} aria-hidden="true" />
              <span className={styles.cartLabel}>Cart</span>
              <span className={`${styles.badge} tabular-nums`}>{totalItems}</span>
            </button>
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
