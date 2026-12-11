import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server/app.js';
import { ensureDatabaseConnected } from '../server/db/client.js';
import { seedIfEmpty } from '../server/db/seed.js';

const app = createApp();
let seededInMemory = false;

/**
 * Vercel Serverless Function entrypoint handling all `/api/*` requests.
 * Reuses pooled MongoDB Atlas connections across warm invocations.
 */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const db = await ensureDatabaseConnected();
  if (db && !seededInMemory) {
    try {
      await seedIfEmpty(db);
      seededInMemory = true;
    } catch {
      // Keep API serving gracefully even if background seed check hits a transient error
    }
  }

  return new Promise<void>((resolve) => {
    res.on('finish', resolve);
    res.on('close', resolve);
    app(req, res);
  });
}
