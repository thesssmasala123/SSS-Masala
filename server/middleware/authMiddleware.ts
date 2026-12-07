import type { NextFunction, Request, Response } from 'express';
import type { Db } from 'mongodb';
import type { DbUser, PublicUser, UserRole } from '../types/db.js';
import {
  parseCookieHeader,
  SESSION_COOKIE_NAME,
  toPublicUser,
  verifySessionToken,
} from '../utils/auth.js';

export interface AuthenticatedRequest extends Request {
  authUser?: PublicUser | null;
}

/**
 * Extracts and verifies the active session user from httpOnly cookie or Bearer header,
 * validating current active status against MongoDB when connected.
 */
export function attachSessionUser(getDbFn: () => Db | null) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    try {
      const cookies = parseCookieHeader(req.headers.cookie);
      const authHeader = req.headers.authorization;
      const bearerToken =
        typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
          ? authHeader.slice(7).trim()
          : '';
      const rawToken = cookies[SESSION_COOKIE_NAME] || bearerToken;
      if (!rawToken) {
        req.authUser = null;
        next();
        return;
      }

      const payload = verifySessionToken(rawToken);
      if (!payload) {
        req.authUser = null;
        next();
        return;
      }

      const db = getDbFn();
      if (db) {
        const dbUser = await db
          .collection<DbUser>('users')
          .findOne({ userId: payload.sub }, { projection: { _id: 0 } });
        if (!dbUser || dbUser.isActive === false) {
          req.authUser = null;
          next();
          return;
        }
        req.authUser = toPublicUser(dbUser);
        next();
        return;
      }

      req.authUser = {
        userId: payload.sub,
        fullName: payload.name,
        email: payload.email,
        role: payload.role,
        isActive: true,
        savedAddresses: [],
        createdAt: new Date(payload.iat * 1000).toISOString(),
      };
      next();
    } catch {
      req.authUser = null;
      next();
    }
  };
}

/**
 * Enforces an authenticated user session (`401` otherwise).
 */
export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  next();
}

/**
 * Enforces both authentication (`401`) and membership in `allowedRoles` (`403`).
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
      return;
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      res.status(403).json({
        error: `Access denied. Requires one of role(s): ${allowedRoles.join(', ')}.`,
      });
      return;
    }
    next();
  };
}
