import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import categoriesData from '../src/data/categories.json';
import productsData from '../src/data/products.json';

beforeEach(() => {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.clear();
  window.sessionStorage.clear();
  window.scrollTo = vi.fn();

  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = (init?.method ?? 'GET').toUpperCase();

    if (url.endsWith('/api/categories') && method === 'GET') {
      return new Response(JSON.stringify({ source: 'local', categories: categoriesData }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.endsWith('/api/products') && method === 'GET') {
      return new Response(JSON.stringify({ source: 'local', products: productsData }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.endsWith('/api/orders') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        customer: Record<string, string>;
        paymentMethod: 'cod' | 'enquiry';
        items: { productId: string; variantLabel: string; quantity: number }[];
      };
      const items = (body.items ?? []).map((item) => {
        const prod = productsData.find((p) => p.id === item.productId)!;
        const variant = prod.variants?.find((v) => v.label === item.variantLabel);
        return {
          productId: prod.id,
          slug: prod.slug,
          name: prod.name,
          image: prod.image,
          variantLabel: variant ? variant.label : prod.packSize,
          unitPrice: variant ? variant.price : prod.price,
          quantity: item.quantity,
        };
      });
      const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
      const shippingEstimate = subtotal >= 499 ? 0 : 49;

      return new Response(
        JSON.stringify({
          order: {
            referenceId: 'ORD-SSS-20261205-4321',
            status: 'received',
            paymentMethod: body.paymentMethod ?? 'cod',
            persistedToDb: true,
            createdAt: new Date().toISOString(),
            customer: body.customer,
            items,
            subtotal,
            shippingEstimate,
            totalEstimate: subtotal + shippingEstimate,
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/api/contact') && method === 'POST') {
      return new Response(
        JSON.stringify({ referenceId: 'ENQ-SSS-554433', persistedToDb: true }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return new Response(JSON.stringify({ error: 'Not mocked' }), { status: 404 });
  });
});

afterEach(() => {
  cleanup();
});
