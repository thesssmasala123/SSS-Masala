import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import type { Db } from 'mongodb';
import { getDb } from './db/client.js';
import { attachSessionUser } from './middleware/authMiddleware.js';
import {
  applySecurityHeaders,
  createRateLimiter,
  isAllowedOrigin,
} from './middleware/security.js';
import { createAuthRouter } from './routes/auth.js';
import { createCatalogueRouter } from './routes/catalogue.js';
import { createContactRouter } from './routes/contact.js';
import { createHealthRouter } from './routes/health.js';
import { createOrdersRouter } from './routes/orders.js';
import { createSettingsRouter } from './routes/settings.js';

export function createApp(getDbFn: () => Db | null = getDb) {
  const app = express();
  app.disable('x-powered-by');
  app.use(applySecurityHeaders);

  const authRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 25,
    message: 'Too many authentication attempts. Please wait a few minutes and try again.',
  });
  const submitRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 30,
    message: 'Too many submissions from this network. Please try again shortly.',
  });

  app.use(
    cors({
      origin: (origin, callback) => {
        callback(null, isAllowedOrigin(origin));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '12mb' }));
  app.use(attachSessionUser(getDbFn));

  app.use('/api/auth/login', authRateLimiter);
  app.use('/api/auth/register', authRateLimiter);
  app.use('/api/auth/setup-owner', authRateLimiter);
  app.post('/api/orders', submitRateLimiter);
  app.post('/api/contact', submitRateLimiter);

  app.use('/api/health', createHealthRouter(getDbFn));
  app.use('/api/auth', createAuthRouter(getDbFn));
  app.use('/api', createCatalogueRouter(getDbFn));
  app.use('/api/orders', createOrdersRouter(getDbFn));
  app.use('/api/contact', createContactRouter(getDbFn));
  app.use('/api/settings', createSettingsRouter(getDbFn));

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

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
