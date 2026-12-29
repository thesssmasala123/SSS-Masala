import { Router } from 'express';
import type { Db } from 'mongodb';
import { loadLocalProducts, type ServerProduct } from '../db/seedData.js';
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/authMiddleware.js';
import type { OrderStatus } from '../types/db.js';

const FREE_SHIPPING_THRESHOLD = 499;
const STANDARD_SHIPPING_FEE = 49;
const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'received',
  'confirmed',
  'packed',
  'dispatched',
  'delivered',
  'cancelled',
]);

interface IncomingOrderItem {
  productId: string;
  variantLabel?: string;
  quantity: number;
}

interface IncomingOrderBody {
  customer?: {
    fullName?: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    postalCode?: string;
  };
  paymentMethod?: 'cod' | 'enquiry';
  items?: IncomingOrderItem[];
}

function clean(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function createOrdersRouter(getDbFn: () => Db | null): Router {
  const router = Router();

  router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as IncomingOrderBody;
    const customer = body.customer ?? {};
    const fullName = clean(customer.fullName, 100);
    const email = clean(customer.email, 120).toLowerCase();
    const phone = clean(customer.phone, 20);
    const address = clean(customer.address, 200);
    const city = clean(customer.city, 80);
    const state = clean(customer.state, 80);
    const postalCode = clean(customer.postalCode, 10);
    const paymentMethod = body.paymentMethod === 'enquiry' ? 'enquiry' : 'cod';

    const errors: Record<string, string> = {};
    if (fullName.length < 2) errors.fullName = 'Full name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Valid email is required.';
    if (phone && !/^[0-9]{10,13}$/.test(phone.replace(/[\s\-()+]/g, ''))) {
      errors.phone = 'Optional phone must be 10–13 digits.';
    }
    if (address.length < 6) errors.address = 'Street address is required.';
    if (city.length < 2) errors.city = 'City is required.';
    if (state.length < 2) errors.state = 'State is required.';
    if (!/^[1-9][0-9]{5}$/.test(postalCode)) {
      errors.postalCode = 'Valid 6-digit Indian PIN code is required.';
    }

    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      errors.items = 'Order must contain at least one item.';
    }

    if (Object.keys(errors).length > 0) {
      res.status(400).json({ error: 'Validation failed', fieldErrors: errors });
      return;
    }

    try {
      const db = getDbFn();
      if (!db) {
        res.status(503).json({
          error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
        });
        return;
      }

      const dbProducts = await db
        .collection<ServerProduct>('products')
        .find({}, { projection: { _id: 0 } })
        .toArray();
      const catalogue = dbProducts.length > 0 ? dbProducts : loadLocalProducts();
      const productMap = new Map(catalogue.map((p) => [p.id, p]));

      const verifiedItems: {
        productId: string;
        slug: string;
        name: string;
        image: string;
        variantLabel: string;
        unitPrice: number;
        quantity: number;
      }[] = [];

      for (const reqItem of rawItems) {
        const product = productMap.get(clean(reqItem.productId, 30));
        if (!product) {
          res.status(400).json({ error: `Unknown product ID: ${reqItem.productId}` });
          return;
        }
        if (product.stockStatus === 'out_of_stock') {
          res.status(400).json({
            error: `"${product.name}" is currently out of stock. Please remove it from your cart before placing an order.`,
          });
          return;
        }
        const qty = Math.max(1, Math.min(99, Math.round(Number(reqItem.quantity) || 1)));
        const requestedVariant = clean(reqItem.variantLabel, 60);
        const matchedVariant = product.variants?.find((v) => v.label === requestedVariant);
        const unitPrice = matchedVariant ? matchedVariant.price : product.price;
        const variantLabel = matchedVariant ? matchedVariant.label : product.packSize;

        verifiedItems.push({
          productId: product.id,
          slug: product.slug,
          name: product.name,
          image: product.image,
          variantLabel,
          unitPrice,
          quantity: qty,
        });
      }

      const subtotal = verifiedItems.reduce(
        (sum, item) => sum + item.unitPrice * item.quantity,
        0,
      );

      let freeThreshold = FREE_SHIPPING_THRESHOLD;
      let standardFee = STANDARD_SHIPPING_FEE;
      try {
        const settingsCol = db.collection<{
          _id?: string;
          freeShippingThreshold?: number;
          demoShippingFee?: number;
        }>('site_settings');
        if (typeof settingsCol?.findOne === 'function') {
          const settingsDoc = await settingsCol.findOne({ _id: 'storefront' });
          if (
            settingsDoc &&
            typeof settingsDoc.freeShippingThreshold === 'number' &&
            Number.isFinite(settingsDoc.freeShippingThreshold)
          ) {
            freeThreshold = settingsDoc.freeShippingThreshold;
          }
          if (
            settingsDoc &&
            typeof settingsDoc.demoShippingFee === 'number' &&
            Number.isFinite(settingsDoc.demoShippingFee)
          ) {
            standardFee = settingsDoc.demoShippingFee;
          }
        }
      } catch {
        // Default shipping constants remain in effect
      }

      const shippingEstimate = subtotal >= freeThreshold ? 0 : standardFee;
      const totalEstimate = subtotal + shippingEstimate;

      const now = new Date();
      const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
        now.getDate(),
      ).padStart(2, '0')}`;
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const referenceId = `ORD-SSS-${datePart}-${randomSuffix}`;

      const nowIso = now.toISOString();
      const orderDoc = {
        referenceId,
        userId: req.authUser!.userId,
        status: 'received' as OrderStatus,
        statusHistory: { received: nowIso } as Partial<Record<OrderStatus, string>>,
        paymentMethod,
        createdAt: nowIso,
        updatedAt: nowIso,
        customer: {
          fullName,
          email,
          phone,
          address,
          city,
          state,
          postalCode,
        },
        items: verifiedItems,
        subtotal,
        shippingEstimate,
        totalEstimate,
      };

      await db.collection('orders').insertOne({ ...orderDoc });

      res.status(201).json({
        order: {
          ...orderDoc,
          persistedToDb: true,
        },
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save order',
      });
    }
  });

  router.get('/my', requireAuth, async (req: AuthenticatedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDbFn();
    if (!db || !req.authUser) {
      res.status(503).json({
        error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
      });
      return;
    }

    const orders = await db
      .collection('orders')
      .find(
        {
          $or: [
            { userId: req.authUser.userId },
            { 'customer.email': req.authUser.email.toLowerCase() },
          ],
        },
        { projection: { _id: 0 } },
      )
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();

    res.json({ orders });
  });

  router.get('/all', requireRole('shop_staff', 'admin'), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDbFn();
    if (!db) {
      res.status(503).json({
        error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
      });
      return;
    }

    const statusParam = clean(req.query.status, 30) as OrderStatus;
    const filter = VALID_ORDER_STATUSES.has(statusParam) ? { status: statusParam } : {};

    const orders = await db
      .collection('orders')
      .find(filter, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .limit(150)
      .toArray();

    res.json({ orders });
  });

  router.patch('/:referenceId/status', requireRole('shop_staff', 'admin'), async (req: AuthenticatedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDbFn();
    if (!db) {
      res.status(503).json({
        error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
      });
      return;
    }

    const referenceId = clean(req.params.referenceId, 40);
    const body = (req.body ?? {}) as {
      status?: unknown;
      expectedDeliveryDate?: unknown;
      expectedDeliveryTime?: unknown;
    };

    const existingOrder = await db
      .collection<{
        referenceId?: string;
        createdAt?: string;
        statusHistory?: Partial<Record<OrderStatus, string>> | null;
      }>('orders')
      .findOne({ referenceId });

    if (!existingOrder) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const updateSet: Record<string, unknown> = {
      updatedByUserId: req.authUser?.userId ?? null,
      updatedAt: nowIso,
    };
    let hasUpdateField = false;

    if (body.status !== undefined) {
      const nextStatus = clean(body.status, 30) as OrderStatus;
      if (!VALID_ORDER_STATUSES.has(nextStatus)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }
      updateSet.status = nextStatus;
      updateSet.statusHistory = {
        ...(existingOrder.createdAt ? { received: existingOrder.createdAt } : {}),
        ...(existingOrder.statusHistory ?? {}),
        [nextStatus]: nowIso,
      };
      hasUpdateField = true;
    }

    if (body.expectedDeliveryDate !== undefined) {
      if (body.expectedDeliveryDate === null || body.expectedDeliveryDate === '') {
        updateSet.expectedDeliveryDate = null;
        hasUpdateField = true;
      } else {
        const dateStr = clean(body.expectedDeliveryDate, 20);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
          res.status(400).json({ error: 'Expected delivery date must be in YYYY-MM-DD format.' });
          return;
        }
        updateSet.expectedDeliveryDate = dateStr;
        hasUpdateField = true;
      }
    }

    if (body.expectedDeliveryTime !== undefined) {
      if (body.expectedDeliveryTime === null || body.expectedDeliveryTime === '') {
        updateSet.expectedDeliveryTime = null;
        hasUpdateField = true;
      } else {
        const timeStr = clean(body.expectedDeliveryTime, 10);
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(timeStr)) {
          res.status(400).json({ error: 'Expected delivery time must be in HH:MM format.' });
          return;
        }
        updateSet.expectedDeliveryTime = timeStr;
        hasUpdateField = true;
      }
    }

    if (!hasUpdateField) {
      res.status(400).json({ error: 'Provide status or expected delivery details to update.' });
      return;
    }

    const result = await db.collection('orders').updateOne({ referenceId }, { $set: updateSet });
    if (result.matchedCount === 0) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const updated = await db
      .collection('orders')
      .findOne({ referenceId }, { projection: { _id: 0 } });
    res.json({ order: updated });
  });

  return router;
}
