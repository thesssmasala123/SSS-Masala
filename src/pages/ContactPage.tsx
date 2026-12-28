import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { FormField } from '../components/ui/FormField';
import { InlineMessage } from '../components/ui/InlineMessage';
import { WhatsAppIcon } from '../components/ui/WhatsAppIcon';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { trackEvent } from '../services/analyticsService';
import { submitContactToApi } from '../services/checkoutService';
import { buildGeneralEnquiryMessage, buildWhatsAppUrl } from '../utils/whatsapp';
import {
  validateContactForm,
  type ContactFormData,
  type FieldErrors,
} from '../utils/validators';
import styles from './ContactPage.module.css';

const INITIAL_CONTACT: ContactFormData = {
  name: '',
  email: '',
  subject: '',
  message: '',
};

export function ContactPage() {
  const { settings } = useSiteSettings();
  usePageMeta({
    title: 'Contact Us',
    description:
      'Contact THE SSS MASALA & KIRANA and submit product or bulk pack enquiries saved directly to our database.',
  });

  const [formData, setFormData] = useState<ContactFormData>(INITIAL_CONTACT);
  const [errors, setErrors] = useState<FieldErrors<ContactFormData>>({});
  const [savedRef, setSavedRef] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (field: keyof ContactFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitError) setSubmitError('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError('');
    setSavedRef('');

    const validationErrors = validateContactForm(formData);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await submitContactToApi(formData);
      setSavedRef(res.referenceId);
      setFormData(INITIAL_CONTACT);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to submit enquiry right now. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Contact Us' }]} />

      <h1 style={{ fontSize: 'var(--text-3xl)', marginBottom: 'var(--space-2)' }}>
        Contact Us
      </h1>
      <p style={{ color: 'var(--color-text-muted)', marginBottom: 'var(--space-6)', maxWidth: '60ch' }}>
        Send us product, bulk pack, or local batter delivery enquiries and our Kadapa team will respond shortly.
      </p>

      <div className={styles.grid}>
        <aside className={styles.infoCard} aria-label="Business contact details">
          <h2>Store Contact Details</h2>

          <div className={styles.infoRow}>
            <Mail size={18} className={styles.infoIcon} aria-hidden="true" />
            <div>
              <span className={styles.label}>Email</span>
              <a href={`mailto:${settings.contact.email}`} className={styles.muted}>
                {settings.contact.email}
              </a>
            </div>
          </div>

          <div className={styles.infoRow}>
            <Phone size={18} className={styles.infoIcon} aria-hidden="true" />
            <div>
              <span className={styles.label}>Phone</span>
              <a
                href={`tel:${settings.contact.phone.replace(/\s+/g, '')}`}
                className={styles.muted}
              >
                {settings.contact.phone}
              </a>
            </div>
          </div>

          <div className={styles.infoRow}>
            <span className={styles.infoIcon} style={{ color: '#15803d' }}>
              <WhatsAppIcon size={18} />
            </span>
            <div>
              <span className={styles.label}>WhatsApp Instant Support</span>
              <a
                href={buildWhatsAppUrl(
                  settings.contact.whatsapp,
                  buildGeneralEnquiryMessage(settings.brandName),
                )}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.muted}
                style={{ fontWeight: 700, color: '#15803d' }}
                onClick={() => trackEvent('whatsapp_click', { location: 'contact_page' })}
              >
                Chat on WhatsApp ({settings.contact.whatsapp})
              </a>
            </div>
          </div>

          <div className={styles.infoRow}>
            <MapPin size={18} className={styles.infoIcon} aria-hidden="true" />
            <div>
              <span className={styles.label}>Address</span>
              <span className={styles.muted}>
                {settings.contact.addressLine1}
                <br />
                {settings.contact.addressLine2}
              </span>
              <br />
              <a
                href="https://www.google.com/maps/dir/?api=1&destination=Kagithalapenta%2C%20Chemmumiyyah%20Pet%2C%20YSR%20Kadapa%2C%20Andhra%20Pradesh%20516003"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.muted}
                style={{ fontWeight: 700, color: 'var(--color-primary)', display: 'inline-block', marginTop: 4 }}
              >
                Get Directions in Google Maps →
              </a>
            </div>
          </div>

          <div className={styles.infoRow}>
            <Clock size={18} className={styles.infoIcon} aria-hidden="true" />
            <div>
              <span className={styles.label}>Support Hours</span>
              <span className={styles.muted}>{settings.contact.hours}</span>
            </div>
          </div>

          <InlineMessage tone="info">
            Typical response time: within 1–2 business days.
          </InlineMessage>
        </aside>

        <form className={styles.formCard} onSubmit={handleSubmit} noValidate>
          <h2>Send an Enquiry</h2>

          {savedRef && (
            <InlineMessage tone="success" title="Enquiry Saved">
              Thank you — your enquiry was saved in our database with reference{' '}
              <strong>{savedRef}</strong>.
            </InlineMessage>
          )}

          {submitError && (
            <InlineMessage tone="error" title="Could not save enquiry">
              {submitError}
            </InlineMessage>
          )}

          <FormField id="contact-name" label="Your Name" required error={errors.name}>
            <input
              id="contact-name"
              type="text"
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="e.g. Meera Nair"
              aria-invalid={Boolean(errors.name)}
            />
          </FormField>

          <FormField id="contact-email" label="Email Address" required error={errors.email}>
            <input
              id="contact-email"
              type="email"
              value={formData.email}
              onChange={(e) => handleChange('email', e.target.value)}
              placeholder="you@example.com"
              aria-invalid={Boolean(errors.email)}
            />
          </FormField>

          <FormField id="contact-subject" label="Subject" required error={errors.subject}>
            <input
              id="contact-subject"
              type="text"
              value={formData.subject}
              onChange={(e) => handleChange('subject', e.target.value)}
              placeholder="Product enquiry or bulk pack question"
              aria-invalid={Boolean(errors.subject)}
            />
          </FormField>

          <FormField id="contact-message" label="Message" required error={errors.message}>
            <textarea
              id="contact-message"
              value={formData.message}
              onChange={(e) => handleChange('message', e.target.value)}
              placeholder="Write your question here..."
              aria-invalid={Boolean(errors.message)}
            />
          </FormField>

          <Button type="submit" size="lg" disabled={isSubmitting}>
            {isSubmitting ? 'Sending...' : 'Send Enquiry'}
          </Button>
        </form>
      </div>
    </div>
  );
}
