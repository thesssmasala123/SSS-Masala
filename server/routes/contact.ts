import { Router } from 'express';
import type { Db } from 'mongodb';
import { requireRole, type AuthenticatedRequest } from '../middleware/authMiddleware.js';

interface ContactBody {
  name?: string;
  email?: string;
  subject?: string;
  message?: string;
}

function clean(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function createContactRouter(getDbFn: () => Db | null): Router {
  const router = Router();

  router.post('/', async (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as ContactBody;
    const name = clean(body.name, 100);
    const email = clean(body.email, 120).toLowerCase();
    const subject = clean(body.subject, 160);
    const message = clean(body.message, 1500);

    const errors: Record<string, string> = {};
    if (name.length < 2) errors.name = 'Please enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (subject.length < 3) errors.subject = 'Please enter a subject.';
    if (message.length < 10) errors.message = 'Please enter at least 10 characters.';

    if (Object.keys(errors).length > 0) {
      res.status(400).json({ error: 'Validation failed', fieldErrors: errors });
      return;
    }

    try {
      const db = getDbFn();
      if (!db) {
        res.status(503).json({
          error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
        });
        return;
      }

      const referenceId = `ENQ-SSS-${Date.now().toString().slice(-6)}`;
      await db.collection('enquiries').insertOne({
        referenceId,
        userId: req.authUser?.userId ?? null,
        name,
        email,
        subject,
        message,
        status: 'new',
        createdAt: new Date().toISOString(),
      });

      res.status(201).json({
        referenceId,
        persistedToDb: true,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save enquiry',
      });
    }
  });

  router.get('/all', requireRole('shop_staff', 'admin'), async (_req, res) => {
    const db = getDbFn();
    if (!db) {
      res.status(503).json({
        error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
      });
      return;
    }

    const enquiries = await db
      .collection('enquiries')
      .find({}, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();

    res.json({ enquiries });
  });

  router.patch('/:referenceId/status', requireRole('shop_staff', 'admin'), async (req, res) => {
    const db = getDbFn();
    if (!db) {
      res.status(503).json({
        error: 'Database connection unavailable. Please verify MongoDB Atlas access.',
      });
      return;
    }

    const referenceId = clean(req.params.referenceId, 40);
    const rawStatus = clean((req.body as { status?: unknown })?.status, 30);
    const allowed = new Set(['new', 'in_progress', 'resolved']);
    if (!allowed.has(rawStatus)) {
      res.status(400).json({ error: 'Invalid enquiry status.' });
      return;
    }

    const result = await db
      .collection('enquiries')
      .updateOne({ referenceId }, { $set: { status: rawStatus, updatedAt: new Date().toISOString() } });
    if (result.matchedCount === 0) {
      res.status(404).json({ error: 'Enquiry not found' });
      return;
    }

    res.json({ ok: true, referenceId, status: rawStatus });
  });

  return router;
}
