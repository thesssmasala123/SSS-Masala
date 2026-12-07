import type { Db } from 'mongodb';

let indexedDbRef: Db | null = null;

/**
 * Creates canonical unique, query, and text search indexes across all storefront collections.
 */
export async function ensureDatabaseIndexes(db: Db): Promise<void> {
  if (indexedDbRef === db) return;

  const categories = db.collection('categories');
  const products = db.collection('products');
  const users = db.collection('users');
  const orders = db.collection('orders');
  const enquiries = db.collection('enquiries');

  await Promise.all([
    categories.createIndex({ slug: 1 }, { unique: true }),
    products.createIndex({ id: 1 }, { unique: true }),
    products.createIndex({ slug: 1 }, { unique: true }),
    products.createIndex({ categorySlug: 1, sortOrder: 1 }),
    products.createIndex(
      { name: 'text', tags: 'text', ingredients: 'text' },
      { name: 'products_search_text' },
    ),
    users.createIndex({ userId: 1 }, { unique: true }),
    users.createIndex({ email: 1 }, { unique: true }),
    users.createIndex({ role: 1 }),
    orders.createIndex({ referenceId: 1 }, { unique: true }),
    orders.createIndex({ userId: 1, createdAt: -1 }),
    orders.createIndex({ 'customer.email': 1, createdAt: -1 }),
    orders.createIndex({ status: 1, createdAt: -1 }),
    enquiries.createIndex({ referenceId: 1 }, { unique: true }),
    enquiries.createIndex({ createdAt: -1 }),
  ]);

  indexedDbRef = db;
}
