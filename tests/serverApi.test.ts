// @vitest-environment node
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import type { Db } from 'mongodb';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../server/app.js';
import { loadLocalCategories, loadLocalProducts } from '../server/db/seedData.js';

interface MockResponse {
  status: number;
  body: Record<string, unknown>;
}

async function dispatchRequest(
  app: ReturnType<typeof createApp>,
  method: string,
  url: string,
  payload?: unknown,
): Promise<MockResponse> {
  return new Promise((resolve, reject) => {
    const socket = new Socket();
    const req = new IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = { host: 'localhost:4000' };

    const rawBody = payload !== undefined ? JSON.stringify(payload) : '';
    if (payload !== undefined) {
      req.headers['content-type'] = 'application/json';
      req.headers['content-length'] = String(Buffer.byteLength(rawBody));
    }

    const res = new ServerResponse(req);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = ((chunk: unknown, ...rest: unknown[]) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      return (origWrite as (...args: unknown[]) => boolean)(chunk, ...rest);
    }) as typeof res.write;

    res.end = ((chunk?: unknown, ...rest: unknown[]) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const text = Buffer.concat(chunks).toString('utf8');
      try {
        resolve({
          status: res.statusCode,
          body: text ? (JSON.parse(text) as Record<string, unknown>) : {},
        });
      } catch (err) {
        reject(err);
      }
      return (origEnd as (...args: unknown[]) => ServerResponse)(chunk, ...rest);
    }) as typeof res.end;

    app(req, res);

    if (rawBody) {
      req.push(rawBody);
    }
    req.push(null);
  });
}

function createMockDb() {
  const insertedOrders: unknown[] = [];
  const insertedEnquiries: unknown[] = [];
  let productsStore = loadLocalProducts().map((p) => ({ ...p }));

  const mockDb = {
    collection: (name: string) => {
      if (name === 'categories') {
        return {
          find: () => ({
            sort: () => ({
              toArray: async () => loadLocalCategories(),
            }),
          }),
        };
      }
      if (name === 'products') {
        return {
          find: (query?: { id?: { $in?: string[] } }) => {
            const ids = query?.id?.$in;
            const matching = ids
              ? productsStore.filter((p) => ids.includes(p.id))
              : productsStore;
            return {
              sort: () => ({
                toArray: async () => matching,
              }),
              toArray: async () => matching,
            };
          },
          findOne: async (query: { slug?: string; id?: string }) =>
            productsStore.find(
              (p) =>
                (query.slug !== undefined && p.slug === query.slug) ||
                (query.id !== undefined && p.id === query.id),
            ) ?? null,
          insertMany: vi.fn(async (docs: Array<Record<string, unknown>>) => {
            productsStore.push(...(docs as unknown as typeof productsStore));
            return { insertedCount: docs.length };
          }),
          updateOne: vi.fn(
            async (
              filter: { id?: string },
              update: { $set?: Record<string, unknown>; $unset?: Record<string, unknown> },
            ) => {
              productsStore = productsStore.map((p) => {
                if (p.id !== filter.id) return p;
                const next = { ...p, ...(update.$set ?? {}) } as Record<string, unknown>;
                if (update.$unset && 'mrp' in update.$unset) {
                  delete next.mrp;
                }
                return next as unknown as (typeof productsStore)[number];
              });
              return { modifiedCount: 1 };
            },
          ),
          deleteOne: vi.fn(async (filter: { id?: string }) => {
            const before = productsStore.length;
            productsStore = productsStore.filter((p) => p.id !== filter.id);
            return { deletedCount: before - productsStore.length };
          }),
        };
      }
      if (name === 'orders') {
        return {
          insertOne: vi.fn(async (doc: unknown) => {
            insertedOrders.push(doc);
            return { insertedId: 'mock-order-id' };
          }),
        };
      }
      if (name === 'enquiries') {
        return {
          insertOne: vi.fn(async (doc: unknown) => {
            insertedEnquiries.push(doc);
            return { insertedId: 'mock-enquiry-id' };
          }),
        };
      }
      return {};
    },
  } as unknown as Db;

  return { mockDb, insertedOrders, insertedEnquiries, getProductsCount: () => productsStore.length };
}

describe('Express + MongoDB Backend API', () => {
  it('returns health status and falls back to local JSON if DB is null', async () => {
    const app = createApp(() => null);

    const healthRes = await dispatchRequest(app, 'GET', '/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');

    const catRes = await dispatchRequest(app, 'GET', '/api/categories');
    expect(catRes.status).toBe(200);
    expect(catRes.body.source).toBe('local');
    expect(catRes.body.categories).toHaveLength(4);

    const prodRes = await dispatchRequest(app, 'GET', '/api/products');
    expect(prodRes.status).toBe(200);
    expect(prodRes.body.products).toHaveLength(17);

    const singleRes = await dispatchRequest(app, 'GET', '/api/products/chicken-pickle');
    expect(singleRes.status).toBe(200);
    expect((singleRes.body.product as { name: string }).name).toBe('Chicken Pickle');

    const missingRes = await dispatchRequest(app, 'GET', '/api/products/nonexistent');
    expect(missingRes.status).toBe(404);
  });

  it('validates and persists orders in MongoDB with server-verified pricing', async () => {
    const { mockDb, insertedOrders } = createMockDb();
    const app = createApp(() => mockDb);

    const badRes = await dispatchRequest(app, 'POST', '/api/orders', {
      customer: { fullName: 'A', email: 'bad', address: 'x', city: '', state: '', postalCode: '00' },
      items: [],
    });
    expect(badRes.status).toBe(400);
    expect(badRes.body.fieldErrors).toBeDefined();

    const goodRes = await dispatchRequest(app, 'POST', '/api/orders', {
      customer: {
        fullName: 'Suresh Babu',
        email: 'suresh@example.com',
        phone: '9876543210',
        address: '100 Jubilee Road',
        city: 'Hyderabad',
        state: 'Telangana',
        postalCode: '500033',
      },
      paymentMethod: 'cod',
      items: [{ productId: 'PCK-004', variantLabel: '250 g Glass Jar', quantity: 2 }],
    });

    expect(goodRes.status).toBe(201);
    const savedOrder = goodRes.body.order as {
      persistedToDb: boolean;
      referenceId: string;
      subtotal: number;
      shippingEstimate: number;
      totalEstimate: number;
    };
    expect(savedOrder.persistedToDb).toBe(true);
    expect(savedOrder.referenceId).toMatch(/^ORD-SSS-/);
    expect(savedOrder.subtotal).toBe(650);
    expect(savedOrder.shippingEstimate).toBe(0);
    expect(savedOrder.totalEstimate).toBe(650);
    expect(insertedOrders).toHaveLength(1);
  });

  it('validates and persists contact enquiries in MongoDB', async () => {
    const { mockDb, insertedEnquiries } = createMockDb();
    const app = createApp(() => mockDb);

    const badRes = await dispatchRequest(app, 'POST', '/api/contact', { name: '' });
    expect(badRes.status).toBe(400);

    const goodRes = await dispatchRequest(app, 'POST', '/api/contact', {
      name: 'Lakshmi',
      email: 'lakshmi@example.com',
      subject: 'Dosa batter bulk pack',
      message: 'Please let me know morning delivery timings for Dosa Batter.',
    });

    expect(goodRes.status).toBe(201);
    expect(goodRes.body.persistedToDb).toBe(true);
    expect(goodRes.body.referenceId).toMatch(/^ENQ-SSS-/);
    expect(insertedEnquiries).toHaveLength(1);
  });

  it('validates and saves bulk products and pack variants in MongoDB', async () => {
    const { mockDb, getProductsCount } = createMockDb();
    const app = createApp(() => mockDb);

    const invalidRes = await dispatchRequest(app, 'POST', '/api/products/bulk', {
      items: [{ name: '', categorySlug: 'unknown', price: 0 }],
    });
    expect(invalidRes.status).toBe(400);

    const bulkRes = await dispatchRequest(app, 'POST', '/api/products/bulk', {
      items: [
        {
          name: 'Garam Masala',
          categorySlug: 'masalas',
          packSize: '100 g',
          price: 145,
          variants: [
            { label: '100 g', price: 145, mrp: 165 },
            { label: '250 g', price: 320, mrp: 360 },
          ],
        },
        {
          name: 'Gongura Pickle',
          categorySlug: 'pickles',
          packSize: '250 g Glass Jar',
          price: 195,
        },
      ],
    });

    expect(bulkRes.status).toBe(201);
    expect(bulkRes.body.source).toBe('mongodb');
    expect(bulkRes.body.insertedCount).toBe(2);
    expect(getProductsCount()).toBe(19);

    const added = bulkRes.body.products as Array<{ id: string; variants: unknown[] }>;
    const variantRes = await dispatchRequest(
      app,
      'PUT',
      `/api/products/${added[1].id}/variants`,
      {
        mode: 'append',
        variants: [{ label: '1 kg Bulk Tub', price: 720, mrp: 800 }],
      },
    );
    expect(variantRes.status).toBe(200);
    expect(
      (variantRes.body.product as { variants: Array<{ label: string }> }).variants,
    ).toHaveLength(2);

    const multiVariantRes = await dispatchRequest(app, 'POST', '/api/products/bulk-variants', {
      productIds: ['PWD-001', 'PWD-002'],
      mode: 'append',
      variants: [{ label: '2 kg Wholesale', price: 990 }],
    });
    expect(multiVariantRes.status).toBe(200);
    expect(multiVariantRes.body.updatedCount).toBe(2);
  });
});
