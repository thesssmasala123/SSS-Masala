import { SITE_CONFIG } from '../../config/site';
import styles from './AnnouncementBar.module.css';

export function AnnouncementBar() {
  return (
    <div className={styles.bar} role="region" aria-label="Storefront notice">
      <div className="container">
        <span className={styles.highlight}>Demo Storefront:</span>{' '}
        {SITE_CONFIG.announcementText.replace('Static Demo Storefront • ', '')}
      </div>
    </div>
  );
}
