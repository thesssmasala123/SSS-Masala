import { Award, Building2, FileCheck2, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { SITE_CONFIG } from '../config/site';
import { useCatalogue } from '../context/CatalogueContext';
import { usePageMeta } from '../hooks/usePageMeta';
import styles from './AboutPage.module.css';

export function AboutPage() {
  usePageMeta({
    title: 'About Us',
    description:
      'About THE SSS MASALA AND KIRANA (SSS Masala & Pickles) — a registered spice processing and food unit in YSR Kadapa, Andhra Pradesh.',
  });

  const { categories } = useCatalogue();

  return (
    <div className="container section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'About Us' }]} />

      <div className={styles.pageWrap}>
        <div className={styles.header}>
          <span className={styles.eyebrow}>YSR Kadapa, Andhra Pradesh • Est. 2019</span>
          <h1 className={styles.title}>About {SITE_CONFIG.brandName}</h1>
          <p className={styles.lead}>
            Operating under our registered trade name <strong>THE SSS MASALA AND KIRANA</strong>,
            we are a Kadapa-based spice grinding and food processing proprietorship bringing everyday
            Indian spice powders, traditional podis, batters, pastes, and pickles to your kitchen.
          </p>
        </div>

        <div className={styles.heroFigure}>
          <img
            src="/images/hero/spice-craft.jpg"
            alt="Stone mortar and pestle with whole Indian spices"
            width={1376}
            height={768}
            className={styles.heroImage}
          />
        </div>

        <section className={styles.sectionBlock} aria-labelledby="who-we-are-heading">
          <h2 id="who-we-are-heading" className={styles.sectionHeading}>
            Our Enterprise &amp; Food Processing Craft
          </h2>
          <div className={styles.storyCopy}>
            <p>
              Founded on 1 March 2019 by proprietor <strong>Shaik Mahaboobtaj</strong>,{' '}
              <strong>THE SSS MASALA AND KIRANA</strong> operates out of Kagithalapenta in YSR
              Kadapa, Andhra Pradesh. Registered under MSME Udyam as a micro manufacturing
              enterprise specialising in the grinding and processing of spices, our unit focuses on
              clean, dependable pantry staples crafted for everyday home cooking.
            </p>
            <p>
              From staple chilli, turmeric, coriander, and coconut powders to South Indian sambar
              and rasam blends, roasted regional podis, fresh kitchen batters, and homestyle pickles,
              every product is prepared and packed under licensed food-safety standards with clear
              ingredient and storage guidance.
            </p>
          </div>
        </section>

        <section className={styles.sectionBlock} aria-labelledby="registrations-heading">
          <h2 id="registrations-heading" className={styles.sectionHeading}>
            Verified Registrations &amp; Compliance
          </h2>
          <div className={styles.credentialsGrid}>
            <article className={styles.credentialCard}>
              <div className={styles.credentialTop}>
                <Building2 size={18} aria-hidden="true" />
                <span>Registered Enterprise</span>
              </div>
              <p className={styles.credentialValue}>THE SSS MASALA AND KIRANA</p>
              <p className={styles.credentialMeta}>
                Proprietorship • Legal Proprietor: Shaik Mahaboobtaj • Incorporated 01 Mar 2019
              </p>
            </article>

            <article className={styles.credentialCard}>
              <div className={styles.credentialTop}>
                <ShieldCheck size={18} aria-hidden="true" />
                <span>FSSAI Registration (FSS Act, 2006)</span>
              </div>
              <p className={styles.credentialValue}>20126232000378</p>
              <p className={styles.credentialMeta}>
                Food Safety and Standards Authority of India • YSR Kadapa, Andhra Pradesh (Valid
                until 15 Apr 2027)
              </p>
            </article>

            <article className={styles.credentialCard}>
              <div className={styles.credentialTop}>
                <FileCheck2 size={18} aria-hidden="true" />
                <span>GST Registration (Form GST REG-06)</span>
              </div>
              <p className={styles.credentialValue}>37CGCPS2234Q1ZV</p>
              <p className={styles.credentialMeta}>
                Regular GST Registration • Effective from 27 Jan 2026
              </p>
            </article>

            <article className={styles.credentialCard}>
              <div className={styles.credentialTop}>
                <Award size={18} aria-hidden="true" />
                <span>MSME Udyam &amp; Food Processing Unit</span>
              </div>
              <p className={styles.credentialValue}>UDYAM-AP-05-0021336</p>
              <p className={styles.credentialMeta}>
                Manufacturing — Grinding and processing of spices • AP Establishment Reg. (LIN):{' '}
                AP-11-31-007-04284176 (Valid until 31 Mar 2029)
              </p>
            </article>
          </div>
        </section>

        <section className={styles.sectionBlock} aria-labelledby="unit-address-heading">
          <h2 id="unit-address-heading" className={styles.sectionHeading}>
            Registered Place of Business
          </h2>
          <div className={styles.contactCard}>
            <div className={styles.contactItem}>
              <MapPin size={18} className={styles.contactIcon} aria-hidden="true" />
              <div>
                <span className={styles.contactLabel}>Principal Premises</span>
                <p className={styles.contactText}>
                  D.No. 54/108-7-1, Kagithalapenta, Chemmumiyyah Pet, YSR Kadapa, Andhra Pradesh –
                  516003, India
                </p>
              </div>
            </div>

            <div className={styles.contactStack}>
              <div className={styles.contactItem}>
                <Phone size={18} className={styles.contactIcon} aria-hidden="true" />
                <div>
                  <span className={styles.contactLabel}>Phone</span>
                  <a href="tel:+916304412656" className={styles.contactLink}>
                    +91 63044 12656
                  </a>
                </div>
              </div>

              <div className={styles.contactItem}>
                <Mail size={18} className={styles.contactIcon} aria-hidden="true" />
                <div>
                  <span className={styles.contactLabel}>Email</span>
                  <a href="mailto:mahaboobtajshaik@gmail.com" className={styles.contactLink}>
                    mahaboobtajshaik@gmail.com
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="categories-overview-heading">
          <h2 id="categories-overview-heading" className={styles.sectionHeading}>
            Explore Our Product Categories
          </h2>
          <div className={styles.categoryList}>
            {categories.map((cat) => (
              <div key={cat.slug} className={styles.categoryCard}>
                <div>
                  <h3 className={styles.categoryTitle}>{cat.name}</h3>
                  <p className={styles.categoryDesc}>{cat.shortDescription}</p>
                </div>
                <div>
                  <Button to={`/category/${cat.slug}`} variant="ghost" size="sm">
                    Browse {cat.name}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
