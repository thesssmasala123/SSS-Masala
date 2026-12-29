import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import categoriesData from '../src/data/categories.json';
import productsData from '../src/data/products.json';
import type { AuthUser, OrderRecord } from '../src/types/store';

beforeEach(() => {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.clear();
  window.sessionStorage.clear();
  window.scrollTo = vi.fn();

  let currentMockUser: AuthUser | null = null;
  const mockUsers: Array<AuthUser & { password: string }> = [];
  const mockOrders: OrderRecord[] = [];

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

    if (url.endsWith('/api/auth/me') && method === 'GET') {
      return new Response(JSON.stringify({ user: currentMockUser }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.endsWith('/api/auth/setup-status') && method === 'GET') {
      const hasAdmin = mockUsers.some((u) => u.role === 'admin');
      return new Response(
        JSON.stringify({ databaseConnected: true, needsOwnerSetup: !hasAdmin }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/api/auth/setup-owner') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        fullName: string;
        email: string;
        password: string;
      };
      const owner: AuthUser & { password: string } = {
        userId: 'USR-OWNER01',
        fullName: body.fullName,
        email: body.email.toLowerCase(),
        role: 'admin',
        isActive: true,
        savedAddresses: [],
        createdAt: new Date().toISOString(),
        password: body.password,
      };
      mockUsers.push(owner);
      const { password: _p, ...pub } = owner;
      currentMockUser = pub;
      return new Response(JSON.stringify({ user: pub }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.endsWith('/api/auth/register') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        fullName: string;
        email: string;
        password: string;
      };
      const cust: AuthUser & { password: string } = {
        userId: `USR-${mockUsers.length + 1}`,
        fullName: body.fullName,
        email: body.email.toLowerCase(),
        role: 'customer',
        isActive: true,
        savedAddresses: [],
        createdAt: new Date().toISOString(),
        password: body.password,
      };
      mockUsers.push(cust);
      const { password: _p, ...pub } = cust;
      currentMockUser = pub;
      return new Response(JSON.stringify({ user: pub }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.endsWith('/api/auth/login') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        email: string;
        password: string;
        portal?: string;
      };
      const match = mockUsers.find(
        (u) => u.email === body.email.toLowerCase() && u.password === body.password,
      );
      if (!match) {
        return new Response(JSON.stringify({ error: 'Invalid email or password.' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (body.portal === 'admin' && match.role !== 'admin' && match.role !== 'shop_staff') {
        return new Response(
          JSON.stringify({
            error: 'Access denied. Only Superadmin or Shop Staff accounts may sign in here.',
          }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          },
        );
      }
      const { password: _p, ...pub } = match;
      currentMockUser = pub;
      return new Response(JSON.stringify({ user: pub }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.endsWith('/api/auth/logout') && method === 'POST') {
      currentMockUser = null;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.endsWith('/api/orders/my') && method === 'GET') {
      if (!currentMockUser) {
        return new Response(JSON.stringify({ error: 'Authentication required.' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const mine = mockOrders.filter((o) => o.userId === currentMockUser?.userId);
      return new Response(JSON.stringify({ orders: mine }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.endsWith('/api/orders/all') && method === 'GET') {
      if (currentMockUser?.role !== 'admin' && currentMockUser?.role !== 'shop_staff') {
        return new Response(JSON.stringify({ error: 'Forbidden' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ orders: [...mockOrders].reverse() }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.endsWith('/api/orders') && method === 'POST') {
      if (!currentMockUser) {
        return new Response(
          JSON.stringify({ error: 'Authentication required. Please sign in.' }),
          {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          },
        );
      }
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        customer: {
          fullName: string;
          email: string;
          phone: string;
          address: string;
          city: string;
          state: string;
          postalCode: string;
        };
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

      const nowIso = new Date().toISOString();
      const createdOrder: OrderRecord = {
        referenceId: 'ORD-SSS-20261205-4321',
        userId: currentMockUser?.userId ?? null,
        status: 'received',
        statusHistory: { received: nowIso },
        paymentMethod: body.paymentMethod ?? 'cod',
        persistedToDb: true,
        createdAt: nowIso,
        updatedAt: nowIso,
        customer: body.customer,
        items,
        subtotal,
        shippingEstimate,
        totalEstimate: subtotal + shippingEstimate,
      };
      mockOrders.push(createdOrder);

      return new Response(JSON.stringify({ order: createdOrder }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const orderStatusMatch = url.match(/\/api\/orders\/([^/]+)\/status$/);
    if (orderStatusMatch && method === 'PATCH') {
      if (currentMockUser?.role !== 'admin' && currentMockUser?.role !== 'shop_staff') {
        return new Response(JSON.stringify({ error: 'Forbidden' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const refId = decodeURIComponent(orderStatusMatch[1]);
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        status?: OrderRecord['status'];
        expectedDeliveryDate?: string | null;
        expectedDeliveryTime?: string | null;
      };
      const target = mockOrders.find((o) => o.referenceId === refId);
      if (!target) {
        return new Response(JSON.stringify({ error: 'Order not found.' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const nowIso = new Date().toISOString();
      target.updatedAt = nowIso;
      if (body.status !== undefined) {
        target.status = body.status;
        if (body.status) {
          target.statusHistory = { ...(target.statusHistory ?? {}), [body.status]: nowIso };
        }
      }
      if (body.expectedDeliveryDate !== undefined) {
        target.expectedDeliveryDate = body.expectedDeliveryDate;
      }
      if (body.expectedDeliveryTime !== undefined) {
        target.expectedDeliveryTime = body.expectedDeliveryTime;
      }
      return new Response(JSON.stringify({ order: target }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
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
