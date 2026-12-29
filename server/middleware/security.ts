import type { NextFunction, Request, Response } from 'express';

const STATIC_ALLOWED_ORIGINS = new Set([
  'https://www.thessssmasala.com',
  'https://thessssmasala.com',
  'https://sss-masala.vercel.app',
]);

const LOCAL_ORIGIN_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/i;

/**
 * Checks whether an incoming request Origin header belongs to the storefront allowlist.
 * Requests without an Origin (same-origin, server-to-server, CLI) are permitted.
 */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  if (STATIC_ALLOWED_ORIGINS.has(origin)) return true;
  return LOCAL_ORIGIN_REGEX.test(origin);
}

/**
 * Attaches defensive HTTP security headers on all API and served responses.
 */
export function applySecurityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  message?: string;
}

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return forwarded[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

/**
 * Creates a lightweight sliding-window per-IP rate limiter middleware to protect
 * authentication and public submission endpoints from brute-force and spam bursts.
 */
export function createRateLimiter({
  windowMs,
  maxRequests,
  message = 'Too many requests. Please wait a moment and try again.',
}: RateLimiterOptions) {
  const buckets = new Map<string, RateLimitEntry>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    if (buckets.size > 1000) {
      for (const [key, entry] of buckets.entries()) {
        if (entry.resetAt <= now) {
          buckets.delete(key);
        }
      }
    }

    const clientKey = `${getClientKey(req)}:${req.baseUrl}${req.path}`;
    const existing = buckets.get(clientKey);
    if (!existing || existing.resetAt <= now) {
      buckets.set(clientKey, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ error: message });
      return;
    }

    next();
  };
}
