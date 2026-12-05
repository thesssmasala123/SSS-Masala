import { Router } from 'express';
import type { Db } from 'mongodb';
import { loadLocalProducts, type ServerProduct } from '../db/seedData.js';

const FREE_SHIPPING_THRESHOLD = 499;
const STANDARD_SHIPPING_FEE = 49;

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

  router.post('/', async (req, res) => {
    const body = (req.body ?? {}) as IncomingOrderBody;
    const customer = body.customer ?? {};
    const fullName = clean(customer.fullName, 100);
    const email = clean(customer.email, 120);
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
      const shippingEstimate = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
      const totalEstimate = subtotal + shippingEstimate;

      const now = new Date();
      const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
        now.getDate(),
      ).padStart(2, '0')}`;
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const referenceId = `ORD-SSS-${datePart}-${randomSuffix}`;

      const orderDoc = {
        referenceId,
        status: 'received',
        paymentMethod,
        createdAt: now.toISOString(),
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

  return router;
}
