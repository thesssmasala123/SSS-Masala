import { Router } from 'express';
import { getLastConnectionError, isDatabaseConnected } from '../db/client.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const connected = isDatabaseConnected();
  res.json({
    status: 'ok',
    database: connected ? 'connected' : 'fallback_local_json',
    error: connected ? null : getLastConnectionError(),
  });
});
