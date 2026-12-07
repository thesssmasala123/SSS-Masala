import { Router } from 'express';
import type { Db } from 'mongodb';
import { getLastConnectedAt, getLastConnectionError } from '../db/client.js';

export function createHealthRouter(getDbFn: () => Db | null): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const db = getDbFn();
    if (!db) {
      res.json({
        status: 'ok',
        database: 'disconnected',
        error: getLastConnectionError() ?? 'MongoDB Atlas not connected.',
        lastConnectedAt: getLastConnectedAt(),
      });
      return;
    }

    try {
      const t0 = Date.now();
      await db.command({ ping: 1 });
      const latencyMs = Date.now() - t0;

      const [categories, products, users, orders, enquiries] = await Promise.all([
        db.collection('categories').countDocuments(),
        db.collection('products').countDocuments(),
        db.collection('users').countDocuments(),
        db.collection('orders').countDocuments(),
        db.collection('enquiries').countDocuments(),
      ]);

      res.json({
        status: 'ok',
        database: 'connected',
        databaseName: db.databaseName,
        latencyMs,
        lastConnectedAt: getLastConnectedAt(),
        collections: { categories, products, users, orders, enquiries },
        error: null,
      });
    } catch (err) {
      res.status(503).json({
        status: 'degraded',
        database: 'error',
        error: err instanceof Error ? err.message : 'Database ping failed.',
      });
    }
  });

  return router;
}
