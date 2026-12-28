import { Router } from 'express';
import type { Db } from 'mongodb';
import {
  loadLocalCategories,
  loadLocalProducts,
  type ServerCategory,
  type ServerProduct,
} from '../db/seedData.js';
import { requireRole, type AuthenticatedRequest } from '../middleware/authMiddleware.js';
import {
  applyServerProductUpdates,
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
    res.setHeader('Cache-Control', 'no-store');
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

  router.post(
    '/categories',
    requireRole('shop_staff', 'admin'),
    async (req, res) => {
      const db = getDbFn();
      if (!db) {
        res.status(503).json({
          error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
        });
        return;
      }

      const body = (req.body ?? {}) as {
        name?: unknown;
        shortDescription?: unknown;
        intro?: unknown;
        filterLabel?: unknown;
        image?: unknown;
      };
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }

      const existingCategories = await db
        .collection<ServerCategory>('categories')
        .find({}, { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } })
        .toArray();
      const baseCategories =
        existingCategories.length > 0 ? existingCategories : loadLocalCategories();

      const existingMatch = baseCategories.find(
        (c) => c.name.trim().toLowerCase() === name.toLowerCase(),
      );
      if (existingMatch) {
        res.json({ ok: true, source: 'mongodb', category: existingMatch });
        return;
      }

      const baseSlug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'custom-category';
      const taken = new Set(baseCategories.map((c) => c.slug));
      let slug = baseSlug;
      let counter = 2;
      while (taken.has(slug)) {
        slug = `${baseSlug}-${counter}`;
        counter += 1;
      }

      const newCategory: ServerCategory = {
        slug,
        name,
        shortDescription:
          typeof body.shortDescription === 'string' && body.shortDescription.trim()
            ? body.shortDescription.trim()
            : `Explore ${name} carefully sourced and packed for your kitchen.`,
        intro:
          typeof body.intro === 'string' && body.intro.trim()
            ? body.intro.trim()
            : `Browse our curated ${name} range prepared with quality ingredients.`,
        image:
          typeof body.image === 'string' && body.image.trim()
            ? body.image.trim()
            : '/images/products/mirchi-powder.jpg',
        filterLabel:
          typeof body.filterLabel === 'string' && body.filterLabel.trim()
            ? body.filterLabel.trim()
            : 'Type',
        subcategories: ['Standard'],
      };

      await db.collection('categories').insertOne({
        ...newCategory,
        sortOrder: baseCategories.length,
        updatedAt: new Date(),
      });

      res.status(201).json({ ok: true, source: 'mongodb', category: newCategory });
    },
  );

  router.put(
    '/categories/:slug',
    requireRole('admin'),
    async (req, res) => {
      const db = getDbFn();
      if (!db) {
        res.status(503).json({
          error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
        });
        return;
      }

      const slug = String(req.params.slug ?? '').trim();
      const existing = await db
        .collection<ServerCategory>('categories')
        .findOne({ slug }, { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } });
      if (!existing) {
        res.status(404).json({ error: 'Category not found' });
        return;
      }

      const body = (req.body ?? {}) as {
        name?: unknown;
        shortDescription?: unknown;
        intro?: unknown;
        filterLabel?: unknown;
        image?: unknown;
      };

      const nextName =
        typeof body.name === 'string' && body.name.trim() ? body.name.trim() : existing.name;
      const nextShort =
        typeof body.shortDescription === 'string' && body.shortDescription.trim()
          ? body.shortDescription.trim()
          : existing.shortDescription;
      const nextIntro =
        typeof body.intro === 'string' && body.intro.trim() ? body.intro.trim() : existing.intro;
      const nextFilterLabel =
        typeof body.filterLabel === 'string' && body.filterLabel.trim()
          ? body.filterLabel.trim()
          : existing.filterLabel;
      const nextImage =
        typeof body.image === 'string' && body.image.trim() ? body.image.trim() : existing.image;

      const updatedCategory: ServerCategory = {
        ...existing,
        name: nextName,
        shortDescription: nextShort,
        intro: nextIntro,
        filterLabel: nextFilterLabel,
        image: nextImage,
      };

      await db
        .collection('categories')
        .updateOne({ slug }, { $set: { ...updatedCategory, updatedAt: new Date() } });

      // Keep product category display labels in sync if the category name changed
      if (nextName !== existing.name) {
        const productsCol = db.collection('products') as unknown as {
          updateMany?: (filter: object, update: object) => Promise<unknown>;
        };
        if (typeof productsCol.updateMany === 'function') {
          await productsCol.updateMany({ categorySlug: slug }, { $set: { category: nextName } });
        }
      }

      res.json({ ok: true, source: 'mongodb', category: updatedCategory });
    },
  );

  router.delete(
    '/categories/:slug',
    requireRole('shop_staff', 'admin'),
    async (req, res) => {
      const db = getDbFn();
      if (!db) {
        res.status(503).json({
          error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
        });
        return;
      }

      const slug = String(req.params.slug ?? '').trim();
      const categoriesCol = db.collection<ServerCategory>('categories');
      const allCategories = await categoriesCol
        .find({}, { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } })
        .toArray();
      const target = allCategories.find((c) => c.slug === slug);

      if (!target) {
        res.status(404).json({ error: 'Category not found' });
        return;
      }

      if (allCategories.length <= 1) {
        res.status(400).json({ error: 'Cannot delete the only remaining category.' });
        return;
      }

      const fallback = allCategories.find((c) => c.slug !== slug) ?? allCategories[0];
      const productsCol = db.collection<ServerProduct>('products') as unknown as {
        countDocuments?: (filter: object) => Promise<number>;
        updateMany?: (filter: object, update: object) => Promise<{ modifiedCount?: number }>;
      };

      let movedCount = 0;
      if (typeof productsCol.countDocuments === 'function') {
        movedCount = await productsCol.countDocuments({ categorySlug: slug });
      }
      if (movedCount > 0 && typeof productsCol.updateMany === 'function') {
        await productsCol.updateMany(
          { categorySlug: slug },
          {
            $set: {
              categorySlug: fallback.slug,
              category: fallback.name,
              updatedAt: new Date(),
            },
          },
        );
      }

      await categoriesCol.deleteOne({ slug });
      res.json({
        ok: true,
        source: 'mongodb',
        deletedSlug: slug,
        reassignedTo: fallback.name,
        movedCount,
      });
    },
  );

  router.get('/products', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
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
    res.setHeader('Cache-Control', 'no-store');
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

  router.post(
    '/products/bulk',
    requireRole('shop_staff', 'admin'),
    async (req: AuthenticatedRequest, res) => {
      const db = getDbFn();
      if (!db) {
        res.status(503).json({
          error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
        });
        return;
      }

      const items = (req.body as { items?: unknown } | undefined)?.items;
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

      const categories = dbCats.length > 0 ? dbCats : loadLocalCategories();
      const existingProducts = dbProds.length > 0 ? dbProds : loadLocalProducts();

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

      const startOrder = existingProducts.length;
      const docsToInsert = builtProducts.map((product, index) => ({
        ...product,
        createdByUserId: req.authUser?.userId ?? null,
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
    },
  );

  router.post(
    '/categories',
    requireRole('shop_staff', 'admin'),
    async (req, res) => {
      const db = getDbFn();
      if (!db) {
        res.status(503).json({
          error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
        });
        return;
      }

      const body = (req.body ?? {}) as {
        name?: unknown;
        shortDescription?: unknown;
        intro?: unknown;
        filterLabel?: unknown;
        image?: unknown;
      };
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }

      const existingCategories = await db
        .collection<ServerCategory>('categories')
        .find({}, { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } })
        .toArray();
      const baseCategories =
        existingCategories.length > 0 ? existingCategories : loadLocalCategories();

      const existingMatch = baseCategories.find(
        (c) => c.name.trim().toLowerCase() === name.toLowerCase(),
      );
      if (existingMatch) {
        res.json({ ok: true, source: 'mongodb', category: existingMatch });
        return;
      }

      const baseSlug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'custom-category';
      const taken = new Set(baseCategories.map((c) => c.slug));
      let slug = baseSlug;
      let counter = 2;
      while (taken.has(slug)) {
        slug = `${baseSlug}-${counter}`;
        counter += 1;
      }

      const newCategory: ServerCategory = {
        slug,
        name,
        shortDescription:
          typeof body.shortDescription === 'string' && body.shortDescription.trim()
            ? body.shortDescription.trim()
            : `Explore ${name} carefully sourced and packed for your kitchen.`,
        intro:
          typeof body.intro === 'string' && body.intro.trim()
            ? body.intro.trim()
            : `Browse our curated ${name} range prepared with quality ingredients.`,
        image:
          typeof body.image === 'string' && body.image.trim()
            ? body.image.trim()
            : '/images/products/mirchi-powder.jpg',
        filterLabel:
          typeof body.filterLabel === 'string' && body.filterLabel.trim()
            ? body.filterLabel.trim()
            : 'Type',
        subcategories: ['Standard'],
      };

      await db.collection('categories').insertOne({
        ...newCategory,
        sortOrder: baseCategories.length,
        updatedAt: new Date(),
      });

      res.status(201).json({ ok: true, source: 'mongodb', category: newCategory });
    },
  );

  router.put(
    '/products/:productId',
    requireRole('shop_staff', 'admin'),
    async (req, res) => {
      const db = getDbFn();
      if (!db) {
        res.status(503).json({
          error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
        });
        return;
      }

      const productId = String(req.params.productId ?? '').trim();
      const existing = await db
        .collection<ServerProduct>('products')
        .findOne({ id: productId }, { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } });
      if (!existing) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }

      const categoryDocs = await db
        .collection<ServerCategory>('categories')
        .find({}, { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } })
        .toArray();
      const categories = categoryDocs.length > 0 ? categoryDocs : loadLocalCategories();

      const { product: updated, unsetFields, error } = applyServerProductUpdates(
        existing,
        req.body,
        categories,
      );
      if (error || !updated) {
        res.status(400).json({ error: error ?? 'Invalid product update payload.' });
        return;
      }

      const setDoc: Record<string, unknown> = {
        ...updated,
        updatedAt: new Date(),
      };
      for (const field of unsetFields) {
        delete setDoc[field];
      }

      const updateOp: { $set: Record<string, unknown>; $unset?: Record<string, ''> } = {
        $set: setDoc,
      };
      if (unsetFields.length > 0) {
        updateOp.$unset = Object.fromEntries(unsetFields.map((f) => [f, '']));
      }

      await db.collection('products').updateOne({ id: productId }, updateOp);
      res.json({ ok: true, source: 'mongodb', product: updated });
    },
  );

  router.post(
    '/categories',
    requireRole('shop_staff', 'admin'),
    async (req, res) => {
      const db = getDbFn();
      if (!db) {
        res.status(503).json({
          error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
        });
        return;
      }

      const body = (req.body ?? {}) as {
        name?: unknown;
        shortDescription?: unknown;
        intro?: unknown;
        filterLabel?: unknown;
        image?: unknown;
      };
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }

      const existingCategories = await db
        .collection<ServerCategory>('categories')
        .find({}, { projection: { _id: 0, sortOrder: 0, updatedAt: 0 } })
        .toArray();
      const baseCategories =
        existingCategories.length > 0 ? existingCategories : loadLocalCategories();

      const existingMatch = baseCategories.find(
        (c) => c.name.trim().toLowerCase() === name.toLowerCase(),
      );
      if (existingMatch) {
        res.json({ ok: true, source: 'mongodb', category: existingMatch });
        return;
      }

      const baseSlug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'custom-category';
      const taken = new Set(baseCategories.map((c) => c.slug));
      let slug = baseSlug;
      let counter = 2;
      while (taken.has(slug)) {
        slug = `${baseSlug}-${counter}`;
        counter += 1;
      }

      const newCategory: ServerCategory = {
        slug,
        name,
        shortDescription:
          typeof body.shortDescription === 'string' && body.shortDescription.trim()
            ? body.shortDescription.trim()
            : `Explore ${name} carefully sourced and packed for your kitchen.`,
        intro:
          typeof body.intro === 'string' && body.intro.trim()
            ? body.intro.trim()
            : `Browse our curated ${name} range prepared with quality ingredients.`,
        image:
          typeof body.image === 'string' && body.image.trim()
            ? body.image.trim()
            : '/images/products/mirchi-powder.jpg',
        filterLabel:
          typeof body.filterLabel === 'string' && body.filterLabel.trim()
            ? body.filterLabel.trim()
            : 'Type',
        subcategories: ['Standard'],
      };

      await db.collection('categories').insertOne({
        ...newCategory,
        sortOrder: baseCategories.length,
        updatedAt: new Date(),
      });

      res.status(201).json({ ok: true, source: 'mongodb', category: newCategory });
    },
  );

  router.put(
    '/products/:productId/variants',
    requireRole('shop_staff', 'admin'),
    async (req, res) => {
      const db = getDbFn();
      if (!db) {
        res.status(503).json({
          error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
        });
        return;
      }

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
    },
  );

  router.post(
    '/products/bulk-variants',
    requireRole('shop_staff', 'admin'),
    async (req, res) => {
      const db = getDbFn();
      if (!db) {
        res.status(503).json({
          error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
        });
        return;
      }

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
    },
  );

  router.delete('/products/:productId', requireRole('admin'), async (req, res) => {
    const db = getDbFn();
    if (!db) {
      res.status(503).json({
        error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
      });
      return;
    }

    const productId = String(req.params.productId ?? '').trim();
    const result = await db.collection('products').deleteOne({ id: productId });
    if (result.deletedCount === 0) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json({ ok: true, source: 'mongodb', deletedId: productId });
  });

  return router;
}
