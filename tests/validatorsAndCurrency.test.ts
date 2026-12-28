import { describe, expect, it } from 'vitest';
import { formatINR } from '../src/utils/formatCurrency';
import {
  buildCartOrderMessage,
  buildProductOrderMessage,
  buildWhatsAppUrl,
  normalizeWhatsAppNumber,
} from '../src/utils/whatsapp';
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

describe('whatsapp utilities', () => {
  it('normalizes domestic and +91 Indian numbers and builds wa.me URLs', () => {
    expect(normalizeWhatsAppNumber('+91 70753 27173')).toBe('917075327173');
    expect(normalizeWhatsAppNumber('7075327173')).toBe('917075327173');
    expect(normalizeWhatsAppNumber('07075327173')).toBe('917075327173');

    const productMsg = buildProductOrderMessage({
      brandName: 'THE SSS MASALA & KIRANA',
      productName: 'Chilli Powder',
      packLabel: '250 g',
      quantity: 2,
      unitPrice: 150,
      totalPrice: 300,
    });
    const url = buildWhatsAppUrl('+91 70753 27173', productMsg);
    expect(url.startsWith('https://wa.me/917075327173?text=')).toBe(true);
    expect(decodeURIComponent(url)).toContain('Chilli Powder');
    expect(decodeURIComponent(url)).toContain('₹300');

    const cartMsg = buildCartOrderMessage({
      brandName: 'THE SSS MASALA & KIRANA',
      items: [
        {
          productId: 'PWD-001',
          slug: 'mirchi-powder',
          name: 'Chilli Powder',
          image: '/images/products/mirchi-powder.jpg',
          variantLabel: '250 g',
          unitPrice: 150,
          quantity: 1,
        },
      ],
      subtotal: 150,
      shippingEstimate: 49,
      totalEstimate: 199,
    });
    expect(cartMsg).toContain('Subtotal: ₹150');
    expect(cartMsg).toContain('Estimated Total: ₹199');
  });
});
