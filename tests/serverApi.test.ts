// @vitest-environment node
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import type { Db } from 'mongodb';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../server/app.js';
import * as dbClient from '../server/db/client.js';
import { loadLocalCategories, loadLocalProducts } from '../server/db/seedData.js';
import { createRateLimiter, isAllowedOrigin } from '../server/middleware/security.js';
import { SITE_URL } from '../src/config/site.js';
import vercelHandler from '../api/index.js';

interface MockResponse {
  status: number;
  headers: ReturnType<ServerResponse['getHeaders']>;
  cookieHeader: string;
  body: Record<string, unknown>;
}

async function dispatchRequest(
  app: ReturnType<typeof createApp>,
  method: string,
  url: string,
  payload?: unknown,
  cookie?: string,
): Promise<MockResponse> {
  return new Promise((resolve, reject) => {
    const socket = new Socket();
    const req = new IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = { host: 'localhost:4000' };
    if (cookie) {
      req.headers.cookie = cookie;
    }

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
      const setCookieRaw = res.getHeader('set-cookie');
      const setCookieStr = Array.isArray(setCookieRaw)
        ? setCookieRaw.map((c) => c.split(';')[0]).join('; ')
        : typeof setCookieRaw === 'string'
          ? setCookieRaw.split(';')[0]
          : '';
      try {
        resolve({
          status: res.statusCode,
          headers: res.getHeaders(),
          cookieHeader: setCookieStr,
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
  const insertedOrders: Array<Record<string, unknown>> = [];
  const insertedEnquiries: Array<Record<string, unknown>> = [];
  const usersStore: Array<Record<string, unknown>> = [];
  let categoriesStore = loadLocalCategories().map((c) => ({ ...c }));
  let siteSettingsStore: Record<string, unknown> | null = null;
  let productsStore = loadLocalProducts().map((p) => ({ ...p }));

  const mockDb = {
    databaseName: 'sss_masala_test',
    command: async () => ({ ok: 1 }),
    collection: (name: string) => {
      if (name === 'categories') {
        return {
          countDocuments: async () => categoriesStore.length,
          find: () => ({
            sort: () => ({
              toArray: async () => categoriesStore,
            }),
            toArray: async () => categoriesStore,
          }),
          findOne: async (query: { slug?: string }) =>
            categoriesStore.find((c) => c.slug === query.slug) ?? null,
          updateOne: vi.fn(
            async (filter: { slug?: string }, update: { $set?: Record<string, unknown> }) => {
              categoriesStore = categoriesStore.map((c) =>
                c.slug === filter.slug ? { ...c, ...(update.$set ?? {}) } : c,
              );
              return { matchedCount: 1 };
            },
          ),
        };
      }
      if (name === 'site_settings') {
        return {
          findOne: async () => siteSettingsStore,
          updateOne: vi.fn(async (_filter: unknown, update: { $set?: Record<string, unknown> }) => {
            siteSettingsStore = { ...(siteSettingsStore ?? {}), ...(update.$set ?? {}) };
            return { matchedCount: 1 };
          }),
        };
      }
      if (name === 'products') {
        return {
          countDocuments: async () => productsStore.length,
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
              return { matchedCount: 1, modifiedCount: 1 };
            },
          ),
          deleteOne: vi.fn(async (filter: { id?: string }) => {
            const before = productsStore.length;
            productsStore = productsStore.filter((p) => p.id !== filter.id);
            return { deletedCount: before - productsStore.length };
          }),
        };
      }
      if (name === 'users') {
        return {
          countDocuments: async (query?: { role?: string }) =>
            query?.role
              ? usersStore.filter((u) => u.role === query.role).length
              : usersStore.length,
          findOne: async (query: { email?: string; userId?: string; role?: string }) =>
            usersStore.find(
              (u) =>
                (query.email !== undefined && u.email === query.email) ||
                (query.userId !== undefined && u.userId === query.userId) ||
                (query.role !== undefined && u.role === query.role),
            ) ?? null,
          find: () => ({
            sort: () => ({
              limit: () => ({
                toArray: async () =>
                  usersStore.map(({ passwordHash: _ph, ...rest }) => rest),
              }),
            }),
          }),
          insertOne: vi.fn(async (doc: Record<string, unknown>) => {
            usersStore.push({ ...doc });
            return { insertedId: doc.userId };
          }),
          updateOne: vi.fn(
            async (filter: { userId?: string }, update: { $set?: Record<string, unknown> }) => {
              let matched = 0;
              for (const u of usersStore) {
                if (u.userId === filter.userId) {
                  Object.assign(u, update.$set ?? {});
                  matched = 1;
                }
              }
              return { matchedCount: matched };
            },
          ),
        };
      }
      if (name === 'orders') {
        return {
          countDocuments: async () => insertedOrders.length,
          insertOne: vi.fn(async (doc: Record<string, unknown>) => {
            insertedOrders.push({ ...doc });
            return { insertedId: doc.referenceId };
          }),
          find: (query?: { $or?: Array<Record<string, unknown>>; status?: string }) => {
            let matching = insertedOrders;
            if (query?.status) {
              matching = insertedOrders.filter((o) => o.status === query.status);
            } else if (query?.$or) {
              const clauses = query.$or;
              matching = insertedOrders.filter((o) =>
                clauses.some(
                  (c) =>
                    (c.userId && o.userId === c.userId) ||
                    (c['customer.email'] &&
                      (o.customer as { email?: string }).email === c['customer.email']),
                ),
              );
            }
            return {
              sort: () => ({
                limit: () => ({
                  toArray: async () => matching,
                }),
              }),
            };
          },
          findOne: async (query: { referenceId?: string }) =>
            insertedOrders.find((o) => o.referenceId === query.referenceId) ?? null,
          updateOne: vi.fn(
            async (filter: { referenceId?: string }, update: { $set?: Record<string, unknown> }) => {
              let matched = 0;
              for (const o of insertedOrders) {
                if (o.referenceId === filter.referenceId) {
                  for (const [k, v] of Object.entries(update.$set ?? {})) {
                    if (k.includes('.')) {
                      const [parent, child] = k.split('.');
                      const existing =
                        typeof o[parent] === 'object' && o[parent] !== null
                          ? (o[parent] as Record<string, unknown>)
                          : {};
                      o[parent] = { ...existing, [child]: v };
                    } else {
                      o[k] = v;
                    }
                  }
                  matched = 1;
                }
              }
              return { matchedCount: matched };
            },
          ),
        };
      }
      if (name === 'enquiries') {
        return {
          countDocuments: async () => insertedEnquiries.length,
          insertOne: vi.fn(async (doc: Record<string, unknown>) => {
            insertedEnquiries.push(doc);
            return { insertedId: 'mock-enquiry-id' };
          }),
          find: () => ({
            sort: () => ({
              limit: () => ({
                toArray: async () => insertedEnquiries,
              }),
            }),
          }),
          updateOne: vi.fn(
            async (
              filter: { referenceId?: string },
              update: { $set?: Record<string, unknown> },
            ) => {
              let matched = 0;
              for (const enq of insertedEnquiries) {
                if (enq.referenceId === filter.referenceId) {
                  Object.assign(enq, update.$set ?? {});
                  matched = 1;
                }
              }
              return { matchedCount: matched };
            },
          ),
        };
      }
      return {};
    },
  } as unknown as Db;

  return { mockDb, insertedOrders, insertedEnquiries, getProductsCount: () => productsStore.length };
}

describe('Express + MongoDB Backend API & RBAC', () => {
  it('returns health status and falls back to local JSON for public reads if DB is null', async () => {
    const app = createApp(() => null);

    const healthRes = await dispatchRequest(app, 'GET', '/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.database).toBe('disconnected');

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

  it('requires authentication to place orders and persists orders in MongoDB with server-verified pricing', async () => {
    const { mockDb, insertedOrders } = createMockDb();
    const app = createApp(() => mockDb);

    // Unauthenticated guests cannot place or list orders
    const guestOrderRes = await dispatchRequest(app, 'POST', '/api/orders', {
      customer: {
        fullName: 'Guest User',
        email: 'guest@example.com',
        phone: '9876543210',
        address: '100 Jubilee Road',
        city: 'Hyderabad',
        state: 'Telangana',
        postalCode: '500033',
      },
      paymentMethod: 'cod',
      items: [{ productId: 'PCK-004', variantLabel: '250 g', quantity: 1 }],
    });
    expect(guestOrderRes.status).toBe(401);

    const guestTrackRes = await dispatchRequest(app, 'GET', '/api/orders/my');
    expect(guestTrackRes.status).toBe(401);

    const custReg = await dispatchRequest(app, 'POST', '/api/auth/register', {
      fullName: 'Suresh Babu',
      email: 'suresh@example.com',
      password: 'CustomerPassword123',
    });
    expect(custReg.status).toBe(201);
    const custCookie = custReg.cookieHeader;

    const badRes = await dispatchRequest(
      app,
      'POST',
      '/api/orders',
      {
        customer: { fullName: 'A', email: 'bad', address: 'x', city: '', state: '', postalCode: '00' },
        items: [],
      },
      custCookie,
    );
    expect(badRes.status).toBe(400);
    expect(badRes.body.fieldErrors).toBeDefined();

    const goodRes = await dispatchRequest(
      app,
      'POST',
      '/api/orders',
      {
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
        items: [{ productId: 'PCK-004', variantLabel: '250 g', quantity: 2 }],
      },
      custCookie,
    );

    expect(goodRes.status).toBe(201);
    const savedOrder = goodRes.body.order as {
      persistedToDb: boolean;
      userId: string;
      referenceId: string;
      subtotal: number;
      shippingEstimate: number;
      totalEstimate: number;
    };
    expect(savedOrder.persistedToDb).toBe(true);
    expect(savedOrder.userId).toBeTruthy();
    expect(savedOrder.referenceId).toMatch(/^ORD-SSS-/);
    expect(savedOrder.subtotal).toBe(650);
    expect(savedOrder.shippingEstimate).toBe(0);
    expect(savedOrder.totalEstimate).toBe(650);
    expect(insertedOrders).toHaveLength(1);

    const myOrdersRes = await dispatchRequest(app, 'GET', '/api/orders/my', undefined, custCookie);
    expect(myOrdersRes.status).toBe(200);
    expect(myOrdersRes.body.orders as unknown[]).toHaveLength(1);

    // Owner/staff can set expectedDeliveryDate via PATCH /api/orders/:id/status
    const ownerBootstrap = await dispatchRequest(app, 'POST', '/api/auth/setup-owner', {
      fullName: 'Owner',
      email: 'owner@sssmasala.in',
      password: 'OwnerPassword123',
    });
    const ownerCookie = ownerBootstrap.cookieHeader;

    const badDateRes = await dispatchRequest(
      app,
      'PATCH',
      `/api/orders/${savedOrder.referenceId}/status`,
      { expectedDeliveryDate: 'tomorrow' },
      ownerCookie,
    );
    expect(badDateRes.status).toBe(400);

    const setDateRes = await dispatchRequest(
      app,
      'PATCH',
      `/api/orders/${savedOrder.referenceId}/status`,
      {
        status: 'confirmed',
        expectedDeliveryDate: '2026-12-30',
        expectedDeliveryTime: '14:30',
      },
      ownerCookie,
    );
    expect(setDateRes.status).toBe(200);
    const updatedOrder = setDateRes.body.order as {
      expectedDeliveryDate?: string;
      expectedDeliveryTime?: string;
      statusHistory?: { received?: string; confirmed?: string };
    };
    expect(updatedOrder.expectedDeliveryDate).toBe('2026-12-30');
    expect(updatedOrder.expectedDeliveryTime).toBe('14:30');
    expect(updatedOrder.statusHistory?.received).toBeTruthy();
    expect(updatedOrder.statusHistory?.confirmed).toBeTruthy();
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

  it('enforces Role-Based Access Control across guest, customer, shop_staff, and admin roles', async () => {
    const { mockDb, getProductsCount } = createMockDb();
    const app = createApp(() => mockDb);

    // 1. Unauthenticated access to protected endpoints is rejected (401)
    const guestBulk = await dispatchRequest(app, 'POST', '/api/products/bulk', {
      items: [{ name: 'Garam Masala', categorySlug: 'masalas', packSize: '100 g', price: 140 }],
    });
    expect(guestBulk.status).toBe(401);

    // 2. Owner bootstrap initializes first admin once and locks down thereafter
    const ownerRes = await dispatchRequest(app, 'POST', '/api/auth/setup-owner', {
      fullName: 'Founder Rao',
      email: 'owner@sssmasala.in',
      password: 'OwnerPassword123',
    });
    expect(ownerRes.status).toBe(201);
    const ownerCookie = ownerRes.cookieHeader;
    expect(ownerCookie).toContain('sss_masala_session=');

    const lockedSetup = await dispatchRequest(app, 'POST', '/api/auth/setup-owner', {
      fullName: 'Rogue',
      email: 'rogue@example.com',
      password: 'Password123',
    });
    expect(lockedSetup.status).toBe(403);

    // 3. Elevated role on /api/auth/register is strictly rejected (403); normal registration creates customer ONLY
    const escalateAttempt = await dispatchRequest(app, 'POST', '/api/auth/register', {
      fullName: 'Rogue Elev',
      email: 'elev@example.com',
      password: 'CustomerPass123',
      role: 'admin',
    });
    expect(escalateAttempt.status).toBe(403);

    const custRes = await dispatchRequest(app, 'POST', '/api/auth/register', {
      fullName: 'Kavya Devi',
      email: 'kavya@example.com',
      password: 'CustomerPass123',
    });
    expect(custRes.status).toBe(201);
    expect((custRes.body.user as { role: string }).role).toBe('customer');
    const custCookie = custRes.cookieHeader;

    const custBulkAttempt = await dispatchRequest(
      app,
      'POST',
      '/api/products/bulk',
      { items: [{ name: 'Hing', categorySlug: 'masalas', packSize: '50 g', price: 110 }] },
      custCookie,
    );
    expect(custBulkAttempt.status).toBe(403);

    // 4. Owner creates shop_staff account; staff can bulk upload & manage orders, but cannot delete products or view users
    const staffCreateRes = await dispatchRequest(
      app,
      'POST',
      '/api/auth/staff',
      {
        fullName: 'Kitchen Staff',
        email: 'staff@sssmasala.in',
        password: 'StaffPassword123',
        role: 'shop_staff',
      },
      ownerCookie,
    );
    expect(staffCreateRes.status).toBe(201);

    const staffLoginRes = await dispatchRequest(app, 'POST', '/api/auth/login', {
      email: 'staff@sssmasala.in',
      password: 'StaffPassword123',
    });
    expect(staffLoginRes.status).toBe(200);
    const staffCookie = staffLoginRes.cookieHeader;

    const staffUsersAttempt = await dispatchRequest(
      app,
      'GET',
      '/api/auth/users',
      undefined,
      staffCookie,
    );
    expect(staffUsersAttempt.status).toBe(403);

    const bulkRes = await dispatchRequest(
      app,
      'POST',
      '/api/products/bulk',
      {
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
            packSize: '250 g',
            price: 195,
          },
        ],
      },
      staffCookie,
    );

    expect(bulkRes.status).toBe(201);
    expect(bulkRes.body.source).toBe('mongodb');
    expect(bulkRes.body.insertedCount).toBe(2);
    expect(getProductsCount()).toBe(19);

    const added = bulkRes.body.products as Array<{ id: string }>;
    const variantRes = await dispatchRequest(
      app,
      'PUT',
      `/api/products/${added[1].id}/variants`,
      {
        mode: 'append',
        variants: [{ label: '1 kg Bulk Tub', price: 720, mrp: 800 }],
      },
      staffCookie,
    );
    expect(variantRes.status).toBe(200);
    expect(
      (variantRes.body.product as { variants: Array<{ label: string }> }).variants,
    ).toHaveLength(2);

    // Superadmin (owner) and staff can edit full product name, price, and description via PUT /api/products/:id
    const editRes = await dispatchRequest(
      app,
      'PUT',
      `/api/products/${added[0].id}`,
      {
        name: 'Royal Garam Masala Special',
        categorySlug: 'masalas',
        description: 'Freshly stone-ground royal garam masala blend.',
        ingredients: ['Cloves', 'Cinnamon', 'Green Cardamom'],
        variants: [
          { label: '100 g', price: 160, mrp: 185 },
          { label: '250 g', price: 350, mrp: 390 },
        ],
      },
      ownerCookie,
    );
    expect(editRes.status).toBe(200);
    expect((editRes.body.product as { name: string }).name).toBe('Royal Garam Masala Special');
    expect((editRes.body.product as { price: number }).price).toBe(160);

    // Invalid empty name returns 400
    const badEditRes = await dispatchRequest(
      app,
      'PUT',
      `/api/products/${added[0].id}`,
      { name: '   ' },
      ownerCookie,
    );
    expect(badEditRes.status).toBe(400);

    // Staff cannot delete products (403); owner can delete products (200)
    const staffDelRes = await dispatchRequest(
      app,
      'DELETE',
      `/api/products/${added[1].id}`,
      undefined,
      staffCookie,
    );
    expect(staffDelRes.status).toBe(403);

    // Strict RBAC: customer cannot log into admin portal (403)
    const custAdminPortalLogin = await dispatchRequest(app, 'POST', '/api/auth/login', {
      email: 'kavya@example.com',
      password: 'CustomerPass123',
      portal: 'admin',
    });
    expect(custAdminPortalLogin.status).toBe(403);

    // Strict RBAC: shop_staff cannot update website settings or categories (admin-only)
    const staffSettingsAttempt = await dispatchRequest(
      app,
      'PUT',
      '/api/settings',
      { brandName: 'Unauthorized Brand' },
      staffCookie,
    );
    expect(staffSettingsAttempt.status).toBe(403);

    const staffCategoryAttempt = await dispatchRequest(
      app,
      'PUT',
      '/api/categories/pickles',
      { name: 'Unauthorized Category' },
      staffCookie,
    );
    expect(staffCategoryAttempt.status).toBe(403);

    // Unknown /api/* endpoints return structured JSON 404
    const api404Res = await dispatchRequest(app, 'GET', '/api/unknown-endpoint');
    expect(api404Res.status).toBe(404);
    expect(api404Res.body.error).toMatch(/API endpoint not found/i);

    // Superadmin can update storewide website settings & categories
    const settingsRes = await dispatchRequest(
      app,
      'PUT',
      '/api/settings',
      { brandName: 'SSS Heritage Spices', freeShippingThreshold: 699, demoShippingFee: 35 },
      ownerCookie,
    );
    expect(settingsRes.status).toBe(200);
    expect((settingsRes.body.settings as { brandName: string }).brandName).toBe(
      'SSS Heritage Spices',
    );

    const catUpdateRes = await dispatchRequest(
      app,
      'PUT',
      '/api/categories/pickles',
      { name: 'Homemade Pickles' },
      ownerCookie,
    );
    expect(catUpdateRes.status).toBe(200);
    expect((catUpdateRes.body.category as { name: string }).name).toBe('Homemade Pickles');

    const ownerDelRes = await dispatchRequest(
      app,
      'DELETE',
      `/api/products/${added[1].id}`,
      undefined,
      ownerCookie,
    );
    expect(ownerDelRes.status).toBe(200);
    expect(getProductsCount()).toBe(18);

    // Out of Stock toggle persists and prevents ordering the out-of-stock product
    const oosRes = await dispatchRequest(
      app,
      'PUT',
      '/api/products/PWD-001',
      { stockStatus: 'out_of_stock' },
      ownerCookie,
    );
    expect(oosRes.status).toBe(200);
    expect((oosRes.body.product as { stockStatus: string }).stockStatus).toBe('out_of_stock');

    const blockedOrderRes = await dispatchRequest(
      app,
      'POST',
      '/api/orders',
      {
        customer: {
          fullName: 'Ramesh',
          email: 'ramesh@example.com',
          phone: '9876543210',
          address: '12 Main Rd',
          city: 'Kadapa',
          state: 'Andhra Pradesh',
          postalCode: '516003',
        },
        paymentMethod: 'cod',
        items: [{ productId: 'PWD-001', variantLabel: '250 g', quantity: 1 }],
      },
      ownerCookie,
    );
    expect(blockedOrderRes.status).toBe(400);
    expect(blockedOrderRes.body.error).toMatch(/out of stock/i);
  });

  it('routes Vercel serverless /api handler cleanly for health and catalogue endpoints', async () => {
    const spy = vi.spyOn(dbClient, 'ensureDatabaseConnected').mockResolvedValue(null);
    const handlerApp = vercelHandler as unknown as ReturnType<typeof createApp>;

    const healthRes = await dispatchRequest(handlerApp, 'GET', '/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');

    const productsRes = await dispatchRequest(handlerApp, 'GET', '/api/products');
    expect(productsRes.status).toBe(200);
    expect(Array.isArray(productsRes.body.products)).toBe(true);
    expect((productsRes.body.products as unknown[]).length).toBeGreaterThanOrEqual(17);

    spy.mockRestore();
  });

  it('enforces security headers, strict CORS allowlist, non-string injection rejection, and rate limiting', async () => {
    expect(SITE_URL).toBe('https://www.thessssmasala.com');

    expect(isAllowedOrigin('https://www.thessssmasala.com')).toBe(true);
    expect(isAllowedOrigin('https://thessssmasala.com')).toBe(true);
    expect(isAllowedOrigin('https://sss-masala.vercel.app')).toBe(true);
    expect(isAllowedOrigin('http://localhost:5173')).toBe(true);
    expect(isAllowedOrigin('https://evil.example.com')).toBe(false);

    const mockDb = createMockDb();
    const app = createApp(() => mockDb as unknown as Db);

    const productsRes = await dispatchRequest(app, 'GET', '/api/products');
    expect(productsRes.status).toBe(200);
    expect(productsRes.headers['x-content-type-options']).toBe('nosniff');
    expect(productsRes.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(productsRes.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(productsRes.headers['permissions-policy']).toBe(
      'camera=(), microphone=(), geolocation=()',
    );
    expect(productsRes.headers['x-powered-by']).toBeUndefined();

    // Rejects operator-shaped objects in JSON payloads safely
    const malformedLoginRes = await dispatchRequest(app, 'POST', '/api/auth/login', {
      email: { $ne: '' },
      password: { $gt: '' },
    });
    expect(malformedLoginRes.status).toBe(400);

    // Rate limiter blocks burst above maxRequests with 429 and Retry-After header
    const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2 });
    const fakeReq = {
      baseUrl: '/api/auth',
      path: '/login',
      headers: { 'x-forwarded-for': '203.0.113.10' },
      socket: { remoteAddress: '203.0.113.10' },
    } as unknown as Parameters<typeof limiter>[0];

    let nextCalls = 0;
    const statusSpy = vi.fn().mockReturnValue({ json: vi.fn() });
    const setHeaderSpy = vi.fn();
    const fakeRes = {
      setHeader: setHeaderSpy,
      status: statusSpy,
    } as unknown as Parameters<typeof limiter>[1];

    limiter(fakeReq, fakeRes, () => {
      nextCalls += 1;
    });
    limiter(fakeReq, fakeRes, () => {
      nextCalls += 1;
    });
    limiter(fakeReq, fakeRes, () => {
      nextCalls += 1;
    });

    expect(nextCalls).toBe(2);
    expect(setHeaderSpy).toHaveBeenCalledWith('Retry-After', expect.any(String));
    expect(statusSpy).toHaveBeenCalledWith(429);
  });
});
