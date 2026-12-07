import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import type { Db } from 'mongodb';
import { getDb } from './db/client.js';
import { createCatalogueRouter } from './routes/catalogue.js';
import { createContactRouter } from './routes/contact.js';
import { healthRouter } from './routes/health.js';
import { createOrdersRouter } from './routes/orders.js';

export function createApp(getDbFn: () => Db | null = getDb) {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '512kb' }));

  app.use('/api/health', healthRouter);
  app.use('/api', createCatalogueRouter(getDbFn));
  app.use('/api/orders', createOrdersRouter(getDbFn));
  app.use('/api/contact', createContactRouter(getDbFn));

  // Serve static frontend build in production
  const distDir = path.resolve(process.cwd(), 'dist');
  if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}
