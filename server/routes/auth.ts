import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import type { Db } from 'mongodb';
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/authMiddleware.js';
import type { DbUser, SavedAddress, UserRole } from '../types/db.js';
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  hashPassword,
  signSessionToken,
  toPublicUser,
  verifyPassword,
} from '../utils/auth.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_ROLES = new Set<UserRole>(['customer', 'shop_staff', 'admin']);

function cleanStr(val: unknown, maxLen = 120): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function requireLiveDb(getDbFn: () => Db | null, res: Response): Db | null {
  const db = getDbFn();
  if (!db) {
    res.status(503).json({
      error: 'Database connection unavailable. Please verify MongoDB Atlas connection.',
    });
    return null;
  }
  return db;
}

function validateCredentialsInput(body: {
  fullName?: unknown;
  email?: unknown;
  password?: unknown;
  phone?: unknown;
}) {
  const fullName = cleanStr(body.fullName, 100);
  const email = cleanStr(body.email, 120).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const phone = cleanStr(body.phone, 20);

  const fieldErrors: Record<string, string> = {};
  if (fullName.length < 2) fieldErrors.fullName = 'Full name must be at least 2 characters.';
  if (!EMAIL_REGEX.test(email)) fieldErrors.email = 'Enter a valid email address.';
  if (password.length < 8) {
    fieldErrors.password = 'Password must be at least 8 characters long.';
  }
  if (phone && !/^[0-9]{10,13}$/.test(phone.replace(/[\s\-()+]/g, ''))) {
    fieldErrors.phone = 'Optional phone must be 10–13 digits.';
  }

  return { fullName, email, password, phone, fieldErrors };
}

export function createAuthRouter(getDbFn: () => Db | null): Router {
  const router = Router();

  router.get('/setup-status', async (_req, res) => {
    const db = getDbFn();
    if (!db) {
      res.json({ databaseConnected: false, needsOwnerSetup: false });
      return;
    }
    try {
      const adminCount = await db.collection<DbUser>('users').countDocuments({ role: 'admin' });
      res.json({ databaseConnected: true, needsOwnerSetup: adminCount === 0 });
    } catch {
      res.json({ databaseConnected: false, needsOwnerSetup: false });
    }
  });

  router.post('/setup-owner', async (req, res) => {
    const db = requireLiveDb(getDbFn, res);
    if (!db) return;

    const existingAdminCount = await db.collection<DbUser>('users').countDocuments({ role: 'admin' });
    if (existingAdminCount > 0) {
      res.status(403).json({
        error: 'Store owner account already exists. Please sign in or ask the owner to add staff.',
      });
      return;
    }

    const { fullName, email, password, phone, fieldErrors } = validateCredentialsInput(
      (req.body ?? {}) as Record<string, unknown>,
    );
    if (Object.keys(fieldErrors).length > 0) {
      res.status(400).json({ error: 'Validation failed', fieldErrors });
      return;
    }

    const existingEmail = await db.collection<DbUser>('users').findOne({ email });
    if (existingEmail) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const ownerDoc: DbUser = {
      userId: `USR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      fullName,
      email,
      ...(phone ? { phone } : {}),
      role: 'admin',
      passwordHash: hashPassword(password),
      isActive: true,
      savedAddresses: [],
      createdAt: now,
      updatedAt: now,
    };

    await db.collection<DbUser>('users').insertOne(ownerDoc);
    const token = signSessionToken(ownerDoc);
    res.setHeader('Set-Cookie', buildSessionCookieHeader(token));
    res.status(201).json({ user: toPublicUser(ownerDoc) });
  });

  router.post('/register', async (req, res) => {
    const db = requireLiveDb(getDbFn, res);
    if (!db) return;

    const rawBody = (req.body ?? {}) as Record<string, unknown>;
    if (rawBody.role !== undefined && rawBody.role !== 'customer') {
      res.status(403).json({
        error: 'Elevated staff or admin accounts can only be provisioned by an existing admin.',
      });
      return;
    }

    const { fullName, email, password, phone, fieldErrors } = validateCredentialsInput(rawBody);
    if (Object.keys(fieldErrors).length > 0) {
      res.status(400).json({ error: 'Validation failed', fieldErrors });
      return;
    }

    const existing = await db.collection<DbUser>('users').findOne({ email });
    if (existing) {
      res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.',
      });
      return;
    }

    const now = new Date().toISOString();
    const customerDoc: DbUser = {
      userId: `USR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      fullName,
      email,
      ...(phone ? { phone } : {}),
      role: 'customer',
      passwordHash: hashPassword(password),
      isActive: true,
      savedAddresses: [],
      createdAt: now,
      updatedAt: now,
    };

    await db.collection<DbUser>('users').insertOne(customerDoc);
    const token = signSessionToken(customerDoc);
    res.setHeader('Set-Cookie', buildSessionCookieHeader(token));
    res.status(201).json({ user: toPublicUser(customerDoc) });
  });

  router.post('/login', async (req, res) => {
    const db = requireLiveDb(getDbFn, res);
    if (!db) return;

    const body = (req.body ?? {}) as {
      email?: unknown;
      password?: unknown;
      portal?: unknown;
    };
    const email = cleanStr(body.email, 120).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const portal = cleanStr(body.portal, 20);

    if (!EMAIL_REGEX.test(email) || !password) {
      res.status(400).json({ error: 'Enter both email address and password.' });
      return;
    }

    const user = await db
      .collection<DbUser>('users')
      .findOne({ email }, { projection: { _id: 0 } });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.isActive === false) {
      res.status(403).json({ error: 'This account has been deactivated by the store owner.' });
      return;
    }

    if (!VALID_ROLES.has(user.role)) {
      res.status(403).json({ error: 'Account role is invalid.' });
      return;
    }

    // Strict RBAC portal gate: customers cannot authenticate into the Superadmin/Staff portal
    if (portal === 'admin' && user.role !== 'admin' && user.role !== 'shop_staff') {
      res.status(403).json({
        error: 'Access denied. Only Superadmin or Shop Staff accounts may sign in here.',
      });
      return;
    }

    const usersCol = db.collection<DbUser>('users') as unknown as {
      updateOne?: (filter: object, update: object) => Promise<unknown>;
    };
    if (typeof usersCol.updateOne === 'function') {
      await usersCol.updateOne(
        { userId: user.userId },
        { $set: { lastLoginAt: new Date().toISOString() } },
      );
    }

    const token = signSessionToken(user);
    res.setHeader('Set-Cookie', buildSessionCookieHeader(token));
    res.json({ user: toPublicUser(user) });
  });

  router.post('/logout', (_req, res) => {
    res.setHeader('Set-Cookie', buildClearSessionCookieHeader());
    res.json({ ok: true });
  });

  router.get('/me', (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser ?? null });
  });

  router.patch('/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = requireLiveDb(getDbFn, res);
    if (!db || !req.authUser) return;

    const body = (req.body ?? {}) as {
      fullName?: unknown;
      phone?: unknown;
      savedAddresses?: unknown;
    };

    const fullName =
      typeof body.fullName === 'string' && body.fullName.trim().length >= 2
        ? cleanStr(body.fullName, 100)
        : req.authUser.fullName;
    const phone =
      body.phone !== undefined ? cleanStr(body.phone, 20) : req.authUser.phone ?? '';

    const rawAddresses = Array.isArray(body.savedAddresses)
      ? body.savedAddresses
      : req.authUser.savedAddresses;

    const savedAddresses: SavedAddress[] = rawAddresses.slice(0, 5).flatMap((addr) => {
      if (!addr || typeof addr !== 'object') return [];
      const candidate = addr as Partial<SavedAddress>;
      const street = cleanStr(candidate.address, 200);
      const city = cleanStr(candidate.city, 80);
      const state = cleanStr(candidate.state, 80);
      const postalCode = cleanStr(candidate.postalCode, 10);
      if (!street || !city || !state || !/^[1-9][0-9]{5}$/.test(postalCode)) {
        return [];
      }
      return [
        {
          id: cleanStr(candidate.id, 30) || `ADDR-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
          label: cleanStr(candidate.label, 40) || 'Home',
          fullName: cleanStr(candidate.fullName, 100) || fullName,
          ...(candidate.phone ? { phone: cleanStr(candidate.phone, 20) } : {}),
          address: street,
          city,
          state,
          postalCode,
        },
      ];
    });

    await db.collection<DbUser>('users').updateOne(
      { userId: req.authUser.userId },
      {
        $set: {
          fullName,
          ...(phone ? { phone } : {}),
          savedAddresses,
          updatedAt: new Date().toISOString(),
        },
      },
    );

    const updated = await db
      .collection<DbUser>('users')
      .findOne({ userId: req.authUser.userId }, { projection: { _id: 0 } });
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    res.json({ user: toPublicUser(updated) });
  });

  /* ================= ADMIN-ONLY USER & STAFF ROLE MANAGEMENT ================= */
  router.get('/users', requireRole('admin'), async (_req, res) => {
    const db = requireLiveDb(getDbFn, res);
    if (!db) return;

    const docs = await db
      .collection<DbUser>('users')
      .find({}, { projection: { _id: 0, passwordHash: 0 } })
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();

    res.json({ users: docs });
  });

  router.post('/staff', requireRole('admin'), async (req, res) => {
    const db = requireLiveDb(getDbFn, res);
    if (!db) return;

    const body = (req.body ?? {}) as Record<string, unknown>;
    const roleRaw = cleanStr(body.role, 20) as UserRole;
    const role: UserRole = roleRaw === 'admin' ? 'admin' : 'shop_staff';
    const { fullName, email, password, phone, fieldErrors } = validateCredentialsInput(body);

    if (Object.keys(fieldErrors).length > 0) {
      res.status(400).json({ error: 'Validation failed', fieldErrors });
      return;
    }

    const existing = await db.collection<DbUser>('users').findOne({ email });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const staffDoc: DbUser = {
      userId: `USR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      fullName,
      email,
      ...(phone ? { phone } : {}),
      role,
      passwordHash: hashPassword(password),
      isActive: true,
      savedAddresses: [],
      createdAt: now,
      updatedAt: now,
    };

    await db.collection<DbUser>('users').insertOne(staffDoc);
    res.status(201).json({ user: toPublicUser(staffDoc) });
  });

  router.patch('/users/:userId/role', requireRole('admin'), async (req: AuthenticatedRequest, res) => {
    const db = requireLiveDb(getDbFn, res);
    if (!db || !req.authUser) return;

    const targetUserId = cleanStr(req.params.userId, 40);
    if (targetUserId === req.authUser.userId) {
      res.status(400).json({ error: 'You cannot change or deactivate your own owner account.' });
      return;
    }

    const body = (req.body ?? {}) as { role?: unknown; isActive?: unknown };
    const nextFields: Record<string, unknown> = { updatedAt: new Date().toISOString() };

    if (body.role !== undefined) {
      const roleCandidate = String(body.role).trim() as UserRole;
      if (!VALID_ROLES.has(roleCandidate)) {
        res.status(400).json({ error: 'Invalid role specified.' });
        return;
      }
      nextFields.role = roleCandidate;
    }

    if (typeof body.isActive === 'boolean') {
      nextFields.isActive = body.isActive;
    }

    // Prevent demoting or deactivating the last active Superadmin account
    const targetUser = await db
      .collection<DbUser>('users')
      .findOne({ userId: targetUserId }, { projection: { _id: 0, passwordHash: 0 } });
    if (!targetUser) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const removingAdminPrivileges =
      targetUser.role === 'admin' &&
      ((nextFields.role !== undefined && nextFields.role !== 'admin') || nextFields.isActive === false);
    if (removingAdminPrivileges) {
      const activeAdmins = await db
        .collection<DbUser>('users')
        .countDocuments({ role: 'admin', isActive: true });
      if (activeAdmins <= 1) {
        res.status(400).json({ error: 'Cannot remove or disable the last active Superadmin.' });
        return;
      }
    }

    const result = await db
      .collection<DbUser>('users')
      .updateOne({ userId: targetUserId }, { $set: nextFields });
    if (result.matchedCount === 0) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const updated = await db
      .collection<DbUser>('users')
      .findOne({ userId: targetUserId }, { projection: { _id: 0, passwordHash: 0 } });
    res.json({ user: updated });
  });

  return router;
}
