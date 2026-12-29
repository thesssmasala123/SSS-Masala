import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCatalogue } from '../../context/CatalogueContext';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import { buildGeneralEnquiryMessage, buildWhatsAppUrl } from '../../utils/whatsapp';
import styles from './Footer.module.css';

export function Footer() {
  const { user } = useAuth();
  const { categories } = useCatalogue();
  const { settings } = useSiteSettings();
  const isStaffOrAdmin = user?.role === 'shop_staff' || user?.role === 'admin';

  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.grid}>
          <div>
            <p className={styles.brandHeading}>
              {settings.brandName} <sup style={{ fontSize: '0.58em', fontWeight: 700 }}>TM</sup>
            </p>
            <p className={styles.brandDesc}>{settings.brandPromise}</p>
            <p className={styles.demoNote}>{settings.demoNoticeShort}</p>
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
                <a
                  href={buildWhatsAppUrl(
                    settings.contact.whatsapp,
                    buildGeneralEnquiryMessage(settings.brandName),
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.link}
                >
                  Chat on WhatsApp
                </a>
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
              {isStaffOrAdmin && (
                <li>
                  <Link to="/admin" className={styles.link}>
                    Staff &amp; Owner Portal
                  </Link>
                </li>
              )}
            </ul>
          </div>

          <div>
            <h2 className={styles.colTitle}>Policies</h2>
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
            &copy; {new Date().getFullYear()} {settings.brandName}.
          </span>
          <span>Prices shown in INR (₹) • Cash on Delivery &amp; Order Enquiry</span>
        </div>
      </div>
    </footer>
  );
}
