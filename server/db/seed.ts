import crypto from 'node:crypto';
import type { Db } from 'mongodb';
import { env } from '../config/env.js';
import type { DbUser } from '../types/db.js';
import { hashPassword } from '../utils/auth.js';
import { closeDatabase, connectToDatabase } from './client.js';
import { ensureDatabaseIndexes } from './indexes.js';
import { loadLocalCategories, loadLocalProducts } from './seedData.js';

/**
 * Upserts canonical baseline categories & seeded products cleanly while preserving
 * any shopkeeper-added products unless `pruneCustomProducts` is explicitly requested.
 */
export async function syncCatalogueToDatabase(
  db: Db,
  options: { pruneCustomProducts?: boolean } = {},
): Promise<{
  categoriesUpserted: number;
  productsUpserted: number;
}> {
  await ensureDatabaseIndexes(db);

  const categories = loadLocalCategories();
  const products = loadLocalProducts();

  const categoriesCol = db.collection('categories');
  const productsCol = db.collection('products');

  await categoriesCol.deleteMany({ slug: { $nin: categories.map((c) => c.slug) } });
  if (options.pruneCustomProducts) {
    await productsCol.deleteMany({ id: { $nin: products.map((p) => p.id) } });
  }

  for (const [index, category] of categories.entries()) {
    await categoriesCol.updateOne(
      { slug: category.slug },
      { $set: { ...category, sortOrder: index, updatedAt: new Date() } },
      { upsert: true },
    );
  }

  for (const [index, product] of products.entries()) {
    await productsCol.updateOne(
      { id: product.id },
      { $set: { ...product, sortOrder: index, updatedAt: new Date() } },
      { upsert: true },
    );
  }

  return {
    categoriesUpserted: categories.length,
    productsUpserted: products.length,
  };
}

/**
 * Seeds an initial owner (`admin`) user solely from environment variables when no admin exists yet.
 */
export async function seedAdminFromEnvIfConfigured(db: Db): Promise<boolean> {
  const email = env.adminSeed.email.trim().toLowerCase();
  const password = env.adminSeed.password.trim();
  const fullName = env.adminSeed.name.trim() || 'Store Owner';

  if (!email || !password) return false;

  const existingAdmin = await db.collection<DbUser>('users').findOne({ role: 'admin' });
  if (existingAdmin) return false;

  const now = new Date().toISOString();
  const userDoc: DbUser = {
    userId: `USR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    fullName,
    email,
    role: 'admin',
    passwordHash: hashPassword(password),
    isActive: true,
    savedAddresses: [],
    createdAt: now,
    updatedAt: now,
  };

  await db.collection<DbUser>('users').insertOne(userDoc);
  return true;
}

export async function seedIfEmpty(db: Db): Promise<void> {
  await ensureDatabaseIndexes(db);
  const count = await db.collection('products').countDocuments();
  if (count === 0) {
    await syncCatalogueToDatabase(db);
  }
  await seedAdminFromEnvIfConfigured(db);
}

// Allow direct CLI execution via `npm run seed`
const isDirectExecution = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isDirectExecution) {
  const pruneCustomProducts = process.argv.includes('--reset-custom');
  connectToDatabase()
    .then(async (db) => {
      if (!db) {
        console.error('Could not connect to MongoDB Atlas. Check MONGODB_URI in .env.');
        process.exitCode = 1;
        return;
      }
      const result = await syncCatalogueToDatabase(db, { pruneCustomProducts });
      const adminCreated = await seedAdminFromEnvIfConfigured(db);
      console.log(
        `Seeded MongoDB Atlas (${db.databaseName}): ${result.categoriesUpserted} categories, ${result.productsUpserted} products.${
          adminCreated ? ' Initial owner account seeded from .env.' : ''
        }`,
      );
    })
    .finally(async () => {
      await closeDatabase();
    });
}
