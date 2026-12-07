import { Link } from 'react-router-dom';
import { SITE_CONFIG } from '../../config/site';
import styles from './AnnouncementBar.module.css';

export function AnnouncementBar() {
  return (
    <div className={styles.bar} role="region" aria-label="Storefront notice">
      <div className={`container ${styles.inner}`}>
        <div className={styles.promo}>
          <span className={styles.highlight}>FREE SHIPPING ₹499+</span>
          <span aria-hidden="true">•</span>
          <span>{SITE_CONFIG.announcementText}</span>
        </div>
        <div className={styles.utilityLinks}>
          <Link to="/account" className={styles.utilityLink}>
            Track Orders
          </Link>
          <Link to="/about" className={styles.utilityLink}>
            Our Story
          </Link>
          <Link to="/faq" className={styles.utilityLink}>
            Storage &amp; FAQ
          </Link>
          <Link to="/contact" className={styles.utilityLink}>
            Help &amp; Contact
          </Link>
        </div>
      </div>
    </div>
  );
}
