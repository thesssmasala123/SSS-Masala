import { useLocation } from 'react-router-dom';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import { trackEvent } from '../../services/analyticsService';
import { buildGeneralEnquiryMessage, buildWhatsAppUrl } from '../../utils/whatsapp';
import { WhatsAppIcon } from './WhatsAppIcon';
import styles from './WhatsAppFloat.module.css';

export function WhatsAppFloat() {
  const { pathname } = useLocation();
  const { settings } = useSiteSettings();

  if (pathname.startsWith('/admin') || pathname.startsWith('/manage')) {
    return null;
  }

  const href = buildWhatsAppUrl(
    settings.contact.phone,
    buildGeneralEnquiryMessage(settings.brandName),
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.floatBtn}
      aria-label="Chat with us on WhatsApp"
      title="Chat on WhatsApp"
      onClick={() => trackEvent('whatsapp_click', { location: 'floating_button', path: pathname })}
    >
      <span className={styles.outerOrbit} aria-hidden="true">
        <span className={styles.orbitOrb} />
      </span>
      <span className={styles.innerOrbit} aria-hidden="true" />
      <span className={styles.badgeSurface} aria-hidden="true">
        <span className={styles.iconSpinner}>
          <WhatsAppIcon size={25} />
        </span>
      </span>
    </a>
  );
}
