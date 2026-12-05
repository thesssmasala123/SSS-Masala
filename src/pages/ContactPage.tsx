import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { FormField } from '../components/ui/FormField';
import { InlineMessage } from '../components/ui/InlineMessage';
import { SITE_CONFIG } from '../config/site';
import { usePageMeta } from '../hooks/usePageMeta';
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
  usePageMeta({
    title: 'Contact Us',
    description:
      'Placeholder contact details and demonstration message form for the SSS Masala & Pickles storefront.',
  });

  const [formData, setFormData] = useState<ContactFormData>(INITIAL_CONTACT);
  const [errors, setErrors] = useState<FieldErrors<ContactFormData>>({});
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (field: keyof ContactFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validateContactForm(formData);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      setSubmitted(false);
      return;
    }
    setSubmitted(true);
    setFormData(INITIAL_CONTACT);
  };

  return (
    <div className="container section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Contact Us' }]} />

      <h1 style={{ fontSize: 'var(--text-3xl)', marginBottom: 'var(--space-2)' }}>
        Contact Us
      </h1>
      <p style={{ color: 'var(--color-text-muted)', marginBottom: 'var(--space-6)', maxWidth: '60ch' }}>
        Sample contact details and enquiry form UI below. Replace placeholder information with verified business details before launch.
      </p>

      <div className={styles.grid}>
        <aside className={styles.infoCard} aria-label="Sample business contact details">
          <h2>Store Contact Details (Placeholder)</h2>

          <div className={styles.infoRow}>
            <Mail size={18} className={styles.infoIcon} aria-hidden="true" />
            <div>
              <span className={styles.label}>Email</span>
              <span className={styles.muted}>{SITE_CONFIG.contact.email}</span>
            </div>
          </div>

          <div className={styles.infoRow}>
            <Phone size={18} className={styles.infoIcon} aria-hidden="true" />
            <div>
              <span className={styles.label}>Phone</span>
              <span className={styles.muted}>{SITE_CONFIG.contact.phone}</span>
            </div>
          </div>

          <div className={styles.infoRow}>
            <MapPin size={18} className={styles.infoIcon} aria-hidden="true" />
            <div>
              <span className={styles.label}>Address</span>
              <span className={styles.muted}>
                {SITE_CONFIG.contact.addressLine1}
                <br />
                {SITE_CONFIG.contact.addressLine2}
              </span>
            </div>
          </div>

          <div className={styles.infoRow}>
            <Clock size={18} className={styles.infoIcon} aria-hidden="true" />
            <div>
              <span className={styles.label}>Support Hours</span>
              <span className={styles.muted}>{SITE_CONFIG.contact.hours}</span>
            </div>
          </div>

          <InlineMessage tone="info">
            Typical response time placeholder: within 1–2 business days once live support is connected.
          </InlineMessage>
        </aside>

        <form className={styles.formCard} onSubmit={handleSubmit} noValidate>
          <h2>Send a Message (Demo Form)</h2>

          {submitted && (
            <InlineMessage tone="success" title="Demo Feedback Received">
              Form validation passed. Because this is a static demonstration site, no message was transmitted to a server.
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

          <Button type="submit" size="lg">
            Submit Demo Enquiry
          </Button>
        </form>
      </div>
    </div>
  );
}
