import { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import {
  SESSION_COOKIE_NAME,
  parseCookieHeader,
  verifySessionToken,
} from '../server/authStore.ts';

export interface AuthenticatedPrincipal {
  uid: string;
  email?: string;
  name?: string;
  playerId?: string;
  authKind: 'firebase' | 'server_session';
}

export interface AuthRequest extends Request {
  user?: AuthenticatedPrincipal;
}

function isCookieCsrfSafe(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  const forwardedHost =
    (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host']) ||
    (typeof req.headers.host === 'string' ? req.headers.host : '');

  if (originHeader && forwardedHost) {
    try {
      const originHost = new URL(originHeader).host;
      if (originHost === forwardedHost) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
  return hasCustomHeader || !originHeader;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();

    // 1. Check server-signed HMAC session token first
    const sessionUser = verifySessionToken(token);
    if (sessionUser) {
      req.user = {
        uid: sessionUser.uid,
        email: sessionUser.email,
        name: sessionUser.displayName,
        playerId: sessionUser.playerId,
        authKind: 'server_session',
      };
      return next();
    }

    // 2. Otherwise verify Firebase ID token
    try {
      const decodedToken = await adminAuth.verifyIdToken(token);
      req.user = {
        uid: decodedToken.uid,
        email: decodedToken.email,
        name: decodedToken.name,
        authKind: 'firebase',
      };
      return next();
    } catch (error) {
      console.error('Error verifying auth token:', error);
      return res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }
  }

  // 3. Fallback to HttpOnly session cookie (with Origin/CSRF protection on mutations)
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    if (!isCookieCsrfSafe(req)) {
      return res.status(403).json({ error: 'Forbidden: Cross-origin request blocked.' });
    }
    const sessionUser = verifySessionToken(cookieToken);
    if (sessionUser) {
      req.user = {
        uid: sessionUser.uid,
        email: sessionUser.email,
        name: sessionUser.displayName,
        playerId: sessionUser.playerId,
        authKind: 'server_session',
      };
      return next();
    }
  }

  return res.status(401).json({ error: 'Unauthorized: Missing token' });
};
