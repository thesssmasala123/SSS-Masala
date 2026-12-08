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
      </div>
    </div>
  );
}
