import { describe, expect, it } from 'vitest';
import { formatINR } from '../src/utils/formatCurrency';
import {
  isValidEmail,
  isValidIndianPin,
  isValidOptionalPhone,
  validateCheckoutForm,
  validateContactForm,
} from '../src/utils/validators';

describe('formatINR', () => {
  it('formats INR amounts with the ₹ symbol and Indian grouping', () => {
    expect(formatINR(145)).toBe('₹145');
    expect(formatINR(1250)).toBe('₹1,250');
    expect(formatINR(-10)).toBe('₹0');
  });
});

describe('validators', () => {
  it('validates email, Indian PIN codes, and optional phone numbers', () => {
    expect(isValidEmail('cook@example.in')).toBe(true);
    expect(isValidEmail('invalid-email')).toBe(false);

    expect(isValidIndianPin('500001')).toBe(true);
    expect(isValidIndianPin('050001')).toBe(false);
    expect(isValidIndianPin('50001')).toBe(false);

    expect(isValidOptionalPhone('')).toBe(true);
    expect(isValidOptionalPhone('9876543210')).toBe(true);
    expect(isValidOptionalPhone('1234')).toBe(false);
  });

  it('rejects incomplete checkout forms and passes valid Indian addresses', () => {
    const invalidErrors = validateCheckoutForm({
      fullName: 'A',
      email: 'bad',
      phone: '123',
      address: 'Hi',
      city: '',
      state: '',
      postalCode: '00000',
    });

    expect(invalidErrors.fullName).toBeDefined();
    expect(invalidErrors.email).toBeDefined();
    expect(invalidErrors.phone).toBeDefined();
    expect(invalidErrors.address).toBeDefined();
    expect(invalidErrors.city).toBeDefined();
    expect(invalidErrors.state).toBeDefined();
    expect(invalidErrors.postalCode).toBeDefined();

    const validErrors = validateCheckoutForm({
      fullName: 'Aarav Rao',
      email: 'aarav@example.com',
      phone: '',
      address: '12 Jubilee Hills Road',
      city: 'Hyderabad',
      state: 'Telangana',
      postalCode: '500033',
    });

    expect(Object.keys(validErrors)).toHaveLength(0);
  });

  it('validates contact enquiries cleanly', () => {
    const errs = validateContactForm({
      name: '',
      email: 'bad',
      subject: 'Hi',
      message: 'Short',
    });
    expect(Object.keys(errs)).toHaveLength(4);
  });
});
