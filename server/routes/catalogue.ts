import { Router } from 'express';
import type { Db } from 'mongodb';
import {
  loadLocalCategories,
  loadLocalProducts,
  type ServerCategory,
  type ServerProduct,
} from '../db/seedData.js';
import {
  buildBulkServerProducts,
  mergeServerProductVariants,
  normalizeVariants,
} from '../utils/productMutations.js';

async function persistProductVariantUpdate(db: Db, updated: ServerProduct) {
  const baseSet = {
    packSize: updated.packSize,
    price: updated.price,
    variants: updated.variants,
    updatedAt: new Date(),
  };

  if (updated.mrp !== undefined) {
    await db
      .collection('products')
      .updateOne({ id: updated.id }, { $set: { ...baseSet, mrp: updated.mrp } });
  } else {
    await db
      .collection('products')
      .updateOne({ id: updated.id }, { $set: baseSet, $unset: { mrp: '' } });
  }
}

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

  router.post('/products/bulk', async (req, res) => {
    const items = (req.body as { items?: unknown } | undefined)?.items;
    const db = getDbFn();

    let existingProducts: ServerProduct[] = loadLocalProducts();
    let categories: ServerCategory[] = loadLocalCategories();
    if (db) {
      try {
        const [dbCats, dbProds] = await Promise.all([
          db
            .collection<ServerCategory>('categories')
            .find({}, { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } })
            .toArray(),
          db
            .collection<ServerProduct>('products')
            .find({}, { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } })
            .toArray(),
        ]);
        if (dbCats.length > 0) categories = dbCats;
        if (dbProds.length > 0) existingProducts = dbProds;
      } catch {
        // Fall back to local baseline when read fails
      }
    }

    const { products: builtProducts, errors } = buildBulkServerProducts(
      items,
      categories,
      existingProducts,
    );

    if (errors.length > 0 || builtProducts.length === 0) {
      res.status(400).json({
        error: errors[0] ?? 'No valid products supplied.',
        details: errors,
      });
      return;
    }

    if (db) {
      try {
        const startOrder = existingProducts.length;
        const docsToInsert = builtProducts.map((product, index) => ({
          ...product,
          sortOrder: startOrder + index,
          updatedAt: new Date(),
        }));
        await db.collection('products').insertMany(docsToInsert);
        res.status(201).json({
          ok: true,
          source: 'mongodb',
          insertedCount: builtProducts.length,
          products: builtProducts,
        });
        return;
      } catch {
        // Return fallback cleanly below
      }
    }

    res.status(201).json({
      ok: true,
      source: 'local',
      insertedCount: builtProducts.length,
      products: builtProducts,
    });
  });

  router.put('/products/:productId/variants', async (req, res) => {
    const productId = String(req.params.productId ?? '').trim();
    const body = (req.body ?? {}) as { variants?: unknown; mode?: unknown };
    const mode = body.mode === 'append' ? 'append' : 'replace';

    const { variants, errors } = normalizeVariants(body.variants);
    if (errors.length > 0 || variants.length === 0) {
      res.status(400).json({
        error: errors[0] ?? 'At least one valid variant is required.',
        details: errors,
      });
      return;
    }

    const db = getDbFn();
    if (db) {
      try {
        const existing = await db
          .collection<ServerProduct>('products')
          .findOne({ id: productId }, { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } });
        if (!existing) {
          res.status(404).json({ error: 'Product not found' });
          return;
        }
        const updated = mergeServerProductVariants(existing, variants, mode);
        await persistProductVariantUpdate(db, updated);
        res.json({ ok: true, source: 'mongodb', product: updated });
        return;
      } catch {
        // Fallback below
      }
    }

    const localTarget = loadLocalProducts().find((p) => p.id === productId);
    if (!localTarget) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    const updatedLocal = mergeServerProductVariants(localTarget, variants, mode);
    res.json({ ok: true, source: 'local', product: updatedLocal });
  });

  router.post('/products/bulk-variants', async (req, res) => {
    const body = (req.body ?? {}) as {
      productIds?: unknown;
      variants?: unknown;
      mode?: unknown;
    };
    const productIds = Array.isArray(body.productIds)
      ? body.productIds.map((id) => String(id).trim()).filter(Boolean)
      : [];
    const mode = body.mode === 'replace' ? 'replace' : 'append';

    if (productIds.length === 0) {
      res.status(400).json({ error: 'Select at least one product to apply variants.' });
      return;
    }

    const { variants, errors } = normalizeVariants(body.variants);
    if (errors.length > 0 || variants.length === 0) {
      res.status(400).json({
        error: errors[0] ?? 'Provide at least one valid variant.',
        details: errors,
      });
      return;
    }

    const db = getDbFn();
    if (db) {
      try {
        const docs = await db
          .collection<ServerProduct>('products')
          .find(
            { id: { $in: productIds } },
            { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } },
          )
          .toArray();
        const updatedProducts: ServerProduct[] = [];
        for (const doc of docs) {
          const updated = mergeServerProductVariants(doc, variants, mode);
          await persistProductVariantUpdate(db, updated);
          updatedProducts.push(updated);
        }
        res.json({
          ok: true,
          source: 'mongodb',
          updatedCount: updatedProducts.length,
          products: updatedProducts,
        });
        return;
      } catch {
        // Fallback below
      }
    }

    const localMatches = loadLocalProducts()
      .filter((p) => productIds.includes(p.id))
      .map((p) => mergeServerProductVariants(p, variants, mode));

    res.json({
      ok: true,
      source: 'local',
      updatedCount: localMatches.length,
      products: localMatches,
    });
  });

  router.delete('/products/:productId', async (req, res) => {
    const productId = String(req.params.productId ?? '').trim();
    const db = getDbFn();
    if (db) {
      try {
        const result = await db.collection('products').deleteOne({ id: productId });
        if (result.deletedCount > 0) {
          res.json({ ok: true, source: 'mongodb', deletedId: productId });
          return;
        }
      } catch {
        // Fall through
      }
    }
    res.json({ ok: true, source: 'local', deletedId: productId });
  });

  return router;
}
