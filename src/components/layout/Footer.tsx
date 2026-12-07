import { Link } from 'react-router-dom';
import { SITE_CONFIG } from '../../config/site';
import { useCatalogue } from '../../context/CatalogueContext';
import styles from './Footer.module.css';

export function Footer() {
  const { categories } = useCatalogue();

  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.grid}>
          <div>
            <p className={styles.brandHeading}>{SITE_CONFIG.brandName}</p>
            <p className={styles.brandDesc}>{SITE_CONFIG.brandPromise}</p>
            <p className={styles.demoNote}>{SITE_CONFIG.demoNoticeShort}</p>
          </div>

          <div>
            <h2 className={styles.colTitle}>Shop Categories</h2>
            <ul className={styles.linkList}>
              <li>
                <Link to="/shop" className={styles.link}>
                  All Products
                </Link>
              </li>
              {categories.map((cat) => (
                <li key={cat.slug}>
                  <Link to={`/category/${cat.slug}`} className={styles.link}>
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className={styles.colTitle}>Store &amp; Help</h2>
            <ul className={styles.linkList}>
              <li>
                <Link to="/about" className={styles.link}>
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/faq" className={styles.link}>
                  FAQ &amp; Storage Guide
                </Link>
              </li>
              <li>
                <Link to="/contact" className={styles.link}>
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/cart" className={styles.link}>
                  View Cart
                </Link>
              </li>
              <li>
                <Link to="/checkout" className={styles.link}>
                  Checkout
                </Link>
              </li>
              <li>
                <Link to="/account" className={styles.link}>
                  My Orders &amp; Account
                </Link>
              </li>
              <li>
                <Link to="/admin" className={styles.link}>
                  Staff &amp; Owner Portal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className={styles.colTitle}>Policies (Placeholders)</h2>
            <ul className={styles.linkList}>
              <li>
                <Link to="/policies/shipping-returns" className={styles.link}>
                  Shipping &amp; Returns
                </Link>
              </li>
              <li>
                <Link to="/policies/privacy" className={styles.link}>
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/policies/terms" className={styles.link}>
                  Terms of Use
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className={styles.bottom}>
          <span>
            &copy; {new Date().getFullYear()} {SITE_CONFIG.brandName}.
          </span>
          <span>Prices shown in INR (₹) • Cash on Delivery &amp; Order Enquiry</span>
        </div>
      </div>
    </footer>
  );
}
