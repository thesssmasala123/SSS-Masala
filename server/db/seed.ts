import type { Db } from 'mongodb';
import { closeDatabase, connectToDatabase } from './client.js';
import { loadLocalCategories, loadLocalProducts } from './seedData.js';

export async function syncCatalogueToDatabase(db: Db): Promise<{
  categoriesUpserted: number;
  productsUpserted: number;
}> {
  const categories = loadLocalCategories();
  const products = loadLocalProducts();

  const categoriesCol = db.collection('categories');
  const productsCol = db.collection('products');

  await categoriesCol.createIndex({ slug: 1 }, { unique: true });
  await productsCol.createIndex({ id: 1 }, { unique: true });
  await productsCol.createIndex({ slug: 1 }, { unique: true });

  // Remove stale documents not present in the canonical 4-category / 17-product catalogue
  await categoriesCol.deleteMany({ slug: { $nin: categories.map((c) => c.slug) } });
  await productsCol.deleteMany({ id: { $nin: products.map((p) => p.id) } });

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

export async function seedIfEmpty(db: Db): Promise<void> {
  const count = await db.collection('products').countDocuments();
  if (count === 0) {
    await syncCatalogueToDatabase(db);
  }
}

// Allow direct CLI execution via `npm run seed`
const isDirectExecution = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isDirectExecution) {
  connectToDatabase()
    .then(async (db) => {
      if (!db) {
        console.error('Could not connect to MongoDB Atlas. Check MONGODB_URI in .env.');
        process.exitCode = 1;
        return;
      }
      const result = await syncCatalogueToDatabase(db);
      console.log(
        `Seeded MongoDB Atlas (${db.databaseName}): ${result.categoriesUpserted} categories, ${result.productsUpserted} products.`,
      );
    })
    .finally(async () => {
      await closeDatabase();
    });
}
