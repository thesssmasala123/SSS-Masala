import type { CheckoutFormData } from '../types/store';

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export function sanitizeText(value: string, maxLength = 240): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isValidIndianPin(pin: string): boolean {
  return /^[1-9][0-9]{5}$/.test(pin.trim());
}

export function isValidOptionalPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-()+]/g, '');
  if (!cleaned) return true;
  return /^[0-9]{10,13}$/.test(cleaned);
}

export function validateCheckoutForm(data: CheckoutFormData): FieldErrors<CheckoutFormData> {
  const errors: FieldErrors<CheckoutFormData> = {};

  if (sanitizeText(data.fullName).length < 2) {
    errors.fullName = 'Please enter a full name (at least 2 characters).';
  }
  if (!isValidEmail(data.email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!isValidOptionalPhone(data.phone)) {
    errors.phone = 'If provided, enter a valid 10-digit mobile number.';
  }
  if (sanitizeText(data.address).length < 6) {
    errors.address = 'Please enter a street address or house/flat detail.';
  }
  if (sanitizeText(data.city).length < 2) {
    errors.city = 'Please enter your city or town.';
  }
  if (sanitizeText(data.state).length < 2) {
    errors.state = 'Please select or enter a state.';
  }
  if (!isValidIndianPin(data.postalCode)) {
    errors.postalCode = 'Please enter a valid 6-digit Indian PIN code (e.g., 500001).';
  }

  return errors;
}

export interface ContactFormData {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export function validateContactForm(data: ContactFormData): FieldErrors<ContactFormData> {
  const errors: FieldErrors<ContactFormData> = {};

  if (sanitizeText(data.name).length < 2) {
    errors.name = 'Please enter your name.';
  }
  if (!isValidEmail(data.email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (sanitizeText(data.subject).length < 3) {
    errors.subject = 'Please enter a short subject.';
  }
  if (sanitizeText(data.message).length < 10) {
    errors.message = 'Please enter a message of at least 10 characters.';
  }

  return errors;
}
