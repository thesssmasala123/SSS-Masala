import {
  Award,
  Building2,
  ExternalLink,
  FileCheck2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { WhatsAppIcon } from '../components/ui/WhatsAppIcon';
import { SITE_CONFIG } from '../config/site';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { buildGeneralEnquiryMessage, buildWhatsAppUrl } from '../utils/whatsapp';
import styles from './AboutPage.module.css';

const STORE_MAP_QUERY = encodeURIComponent(
  'Kagithalapenta, Chemmumiyyah Pet, YSR Kadapa, Andhra Pradesh 516003',
);
const GOOGLE_MAPS_EMBED_URL = `https://maps.google.com/maps?q=${STORE_MAP_QUERY}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
const GOOGLE_MAPS_OPEN_URL = `https://www.google.com/maps/search/?api=1&query=${STORE_MAP_QUERY}`;

export function AboutPage() {
  const { settings } = useSiteSettings();
  usePageMeta({
    title: 'About Us',
    description:
      'About THE SSS MASALA AND KIRANA (SSS Masala & Pickles) — a registered spice processing and food unit in YSR Kadapa, Andhra Pradesh.',
  });

  return (
    <div className="container section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'About Us' }]} />

      <div className={styles.pageWrap}>
        <section className={styles.heroGrid} aria-labelledby="about-heading">
          <div>
            <span className={styles.eyebrow}>YSR Kadapa, Andhra Pradesh • Est. 2019</span>
            <h1 id="about-heading" className={styles.title}>
              About {SITE_CONFIG.brandName}
            </h1>
            <p className={styles.lead}>
              Operating under our registered trade name <strong>THE SSS MASALA AND KIRANA</strong>,
              we are a Kadapa-based proprietorship led by proprietor{' '}
              <strong>Shaik Mahaboobtaj</strong>, incorporated on <strong>1 March 2019</strong>.
            </p>
            <div className={styles.storyStack}>
              <p className={styles.storyBody}>
                Registered under MSME Udyam as a micro manufacturing enterprise specialising in the{' '}
                <strong>grinding and processing of spices</strong> and licensed as a{' '}
                <strong>Food Processing Unit</strong> in Kagithalapenta, YSR Kadapa, we focus on
                clean, reliable kitchen staples crafted for everyday home cooking.
              </p>
              <p className={styles.storyBody}>
                Our range covers everyday spice powders (chilli, turmeric, coriander, and coconut
                powders), South Indian sambar and rasam blends, roasted regional podis, fresh
                batters, ginger-garlic paste, and homestyle pickles prepared under FSSAI food safety
                compliance.
              </p>
            </div>
          </div>

          <div className={styles.heroFigure}>
            <img
              src="/images/hero/about-enterprise.jpg"
              alt="Freshly milled red chilli, turmeric, and coriander powders in brass bowls alongside sealed glass pickle jars in a traditional Indian spice kitchen"
              width={1200}
              height={896}
              className={styles.heroImage}
            />
          </div>
        </section>

        <section aria-labelledby="registrations-heading">
          <h2 id="registrations-heading" className={styles.sectionHeading}>
            Verified Registrations &amp; Compliance
          </h2>
          <div className={styles.credentialsGrid}>
            <article className={styles.credentialCard}>
              <div className={styles.credentialTop}>
                <Building2 size={16} aria-hidden="true" />
                <span>Registered Enterprise</span>
              </div>
              <p className={styles.credentialValue}>THE SSS MASALA AND KIRANA</p>
              <p className={styles.credentialMeta}>
                Proprietorship • Legal Proprietor: Shaik Mahaboobtaj • Incorporated 01 Mar 2019
              </p>
            </article>

            <article className={styles.credentialCard}>
              <div className={styles.credentialTop}>
                <ShieldCheck size={16} aria-hidden="true" />
                <span>FSSAI Registration</span>
              </div>
              <p className={styles.credentialValue}>20126232000378</p>
              <p className={styles.credentialMeta}>
                Food Safety and Standards Authority of India • YSR Kadapa, Andhra Pradesh (Valid
                until 15 Apr 2027)
              </p>
            </article>

            <article className={styles.credentialCard}>
              <div className={styles.credentialTop}>
                <FileCheck2 size={16} aria-hidden="true" />
                <span>GST Registration</span>
              </div>
              <p className={styles.credentialValue}>37CGCPS2234Q1ZV</p>
              <p className={styles.credentialMeta}>
                Form GST REG-06 (Regular) • Effective 27 Jan 2026 • YSR Kadapa, Andhra Pradesh
              </p>
            </article>

            <article className={styles.credentialCard}>
              <div className={styles.credentialTop}>
                <Award size={16} aria-hidden="true" />
                <span>MSME Udyam &amp; Unit</span>
              </div>
              <p className={styles.credentialValue}>UDYAM-AP-05-0021336</p>
              <p className={styles.credentialMeta}>
                Micro Manufacturing (Grinding &amp; processing of spices) • AP LIN:{' '}
                AP-11-31-007-04284176 (Valid until 31 Mar 2029)
              </p>
            </article>
          </div>
        </section>

        <section aria-labelledby="unit-address-heading">
          <div className={styles.locationHeader}>
            <h2 id="unit-address-heading" className={styles.sectionHeading}>
              Registered Place of Business
            </h2>
            <a
              href={GOOGLE_MAPS_OPEN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.openMapPill}
            >
              <MapPin size={15} aria-hidden="true" />
              <span>Open in Google Maps</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>

          <div className={styles.locationCard}>
            <div className={styles.mapFrameWrap}>
              <iframe
                title="THE SSS MASALA AND KIRANA location on Google Maps"
                src={GOOGLE_MAPS_EMBED_URL}
                className={styles.mapFrame}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>

            <div className={styles.locationFooter}>
              <div className={styles.locationAddressBlock}>
                <p className={styles.locationTitle}>THE SSS MASALA AND KIRANA (Kadapa Unit)</p>
                <p className={styles.contactText}>
                  D.No. 54/108-7-1, Kagithalapenta, Chemmumiyyah Pet (Near 44th Division
                  Sachivalayam), YSR Kadapa, Andhra Pradesh – 516003, India
                </p>
              </div>

              <div className={styles.locationActions}>
                <a
                  href={`tel:${settings.contact.phone.replace(/\s+/g, '')}`}
                  className={styles.actionBtnPrimary}
                >
                  <Phone size={15} aria-hidden="true" />
                  <span>{settings.contact.phone}</span>
                </a>
                <a
                  href={`tel:${settings.contact.whatsapp.replace(/\s+/g, '')}`}
                  className={styles.actionBtnPrimary}
                >
                  <Phone size={15} aria-hidden="true" />
                  <span>{settings.contact.whatsapp}</span>
                </a>
                <a
                  href={buildWhatsAppUrl(
                    settings.contact.whatsapp,
                    buildGeneralEnquiryMessage(settings.brandName),
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.actionBtnWhatsapp}
                >
                  <WhatsAppIcon size={15} />
                  <span>WhatsApp</span>
                </a>
                <a
                  href={`mailto:${settings.contact.email}`}
                  className={styles.actionBtnSecondary}
                >
                  <Mail size={15} aria-hidden="true" />
                  <span>{settings.contact.email}</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
