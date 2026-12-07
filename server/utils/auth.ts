import crypto from 'node:crypto';
import { env } from '../config/env.js';
import type { DbUser, PublicUser, UserRole } from '../types/db.js';

export const SESSION_COOKIE_NAME = 'sss_masala_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const DEV_EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

export interface SessionTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  iat: number;
  exp: number;
}

function getSigningSecret(): string {
  if (env.jwtSecret && env.jwtSecret.length >= 16) {
    return env.jwtSecret;
  }
  if (env.nodeEnv === 'production') {
    throw new Error('JWT_SECRET must be set (at least 16 chars) in production environment.');
  }
  return DEV_EPHEMERAL_SECRET;
}

/**
 * Hashes a plain-text password using salted `scrypt` (`16-byte salt` + `64-byte derived key`).
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

/**
 * Timing-safe verification of a plain-text password against a stored `scrypt$...` hash.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) return false;

  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

/**
 * Signs an HS256 JWT token for an authenticated user session.
 */
export function signSessionToken(
  user: Pick<DbUser, 'userId' | 'email' | 'fullName' | 'role'>,
  ttlSeconds = SESSION_TTL_SECONDS,
): string {
  const secret = getSigningSecret();
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadObj: SessionTokenPayload = {
    sub: user.userId,
    email: user.email,
    name: user.fullName,
    role: user.role,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const payload = base64UrlEncode(JSON.stringify(payloadObj));
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${payload}`)
    .digest('base64url');

  return `${header}.${payload}.${signature}`;
}

/**
 * Verifies an HS256 JWT token signature and expiration cleanly.
 */
export function verifySessionToken(token: string): SessionTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;

  try {
    const secret = getSigningSecret();
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(`${header}.${payload}`)
      .digest();
    const actualSig = Buffer.from(signature, 'base64url');
    if (expectedSig.length !== actualSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

    const decoded = JSON.parse(base64UrlDecode(payload)) as Partial<SessionTokenPayload>;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      !decoded.sub ||
      !decoded.email ||
      !decoded.role ||
      typeof decoded.exp !== 'number' ||
      decoded.exp <= nowSec
    ) {
      return null;
    }

    return decoded as SessionTokenPayload;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

export function buildSessionCookieHeader(token: string, maxAgeSeconds = SESSION_TTL_SECONDS): string {
  const secureFlag = env.nodeEnv === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(
    token,
  )}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAgeSeconds}${secureFlag}`;
}

export function buildClearSessionCookieHeader(): string {
  const secureFlag = env.nodeEnv === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secureFlag}`;
}

export function toPublicUser(user: DbUser): PublicUser {
  return {
    userId: user.userId,
    fullName: user.fullName,
    email: user.email,
    ...(user.phone ? { phone: user.phone } : {}),
    role: user.role,
    isActive: user.isActive,
    savedAddresses: Array.isArray(user.savedAddresses) ? user.savedAddresses : [],
    createdAt: user.createdAt,
  };
}
