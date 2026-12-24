import crypto from 'crypto';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'liparouter_session';

export interface SessionPayload {
  userId: string;
  organizationId: string;
  email: string;
  role: string;
  exp: number;
}

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('SESSION_SECRET environment variable is not configured.');
  }
  return secret;
}

export function signSession(payload: Omit<SessionPayload, 'exp'>, ttlSeconds = 60 * 60 * 24 * 7): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySession(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  try {
    const secret = getSecret();
    const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length) {
      console.log('[diag] verifySession sig length mismatch:', a.length, 'vs', b.length);
      return null;
    }
    if (!crypto.timingSafeEqual(a, b)) {
      console.log('[diag] verifySession signature mismatch');
      return null;
    }
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) {
      console.log('[diag] verifySession expired:', data.exp, 'now:', Math.floor(Date.now() / 1000));
      return null;
    }
    return data;
  } catch (e) {
    console.log('[diag] verifySession error:', (e as Error).message);
    return null;
  }
}

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const jar = await cookies();
  let token = jar.get(COOKIE_NAME)?.value;
  // Fallback: read directly from request headers if cookies() returns nothing
  if (!token) {
    try {
      const { headers } = await import('next/headers');
      const h = await headers();
      const cookieHeader = h.get('cookie') || '';
      const match = cookieHeader.match(new RegExp(`${COOKIE_NAME}=([^;]+)`));
      if (match) token = decodeURIComponent(match[1]);
    } catch { /* ignore */ }
  }
  console.log('[diag] getSessionFromCookies cookie present:', !!token, 'length:', token?.length ?? 0);
  return verifySession(token);
}

export function getSessionCookieOptions() {
  return {
    name: COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  };
}
