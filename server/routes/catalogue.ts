import { Router } from 'express';
import type { Db } from 'mongodb';
import {
  loadLocalCategories,
  loadLocalProducts,
  type ServerCategory,
  type ServerProduct,
} from '../db/seedData.js';

export function createCatalogueRouter(getDbFn: () => Db | null): Router {
  const router = Router();

  router.get('/categories', async (_req, res) => {
    try {
      const db = getDbFn();
      if (db) {
        const docs = await db
          .collection<ServerCategory & { sortOrder?: number }>('categories')
          .find({}, { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } })
          .sort({ sortOrder: 1 })
          .toArray();
        if (docs.length > 0) {
          res.json({ source: 'mongodb', categories: docs });
          return;
        }
      }
      res.json({ source: 'local', categories: loadLocalCategories() });
    } catch {
      res.json({ source: 'local', categories: loadLocalCategories() });
    }
  });

  router.get('/products', async (_req, res) => {
    try {
      const db = getDbFn();
      if (db) {
        const docs = await db
          .collection<ServerProduct & { sortOrder?: number }>('products')
          .find({}, { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } })
          .sort({ sortOrder: 1 })
          .toArray();
        if (docs.length > 0) {
          res.json({ source: 'mongodb', products: docs });
          return;
        }
      }
      res.json({ source: 'local', products: loadLocalProducts() });
    } catch {
      res.json({ source: 'local', products: loadLocalProducts() });
    }
  });

  router.get('/products/:slug', async (req, res) => {
    const slug = String(req.params.slug ?? '').trim();
    try {
      const db = getDbFn();
      if (db) {
        const product = await db
          .collection<ServerProduct>('products')
          .findOne({ slug }, { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } });
        if (product) {
          res.json({ source: 'mongodb', product });
          return;
        }
      }
      const local = loadLocalProducts().find((p) => p.slug === slug);
      if (!local) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      res.json({ source: 'local', product: local });
    } catch {
      const local = loadLocalProducts().find((p) => p.slug === slug);
      if (!local) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      res.json({ source: 'local', product: local });
    }
  });

  return router;
}
