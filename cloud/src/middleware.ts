import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifySession } from '@/lib/auth';

const PUBLIC_PATHS = ['/', '/login', '/register', '/features', '/how-it-works', '/pricing', '/supported-routers', '/documentation', '/downloads', '/downloads/installer'];
const PUBLIC_PREFIXES = ['/api/auth/', '/api/health', '/_next/', '/favicon.ico'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();
  if (PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) return NextResponse.next();

  const token = req.cookies.get('liparouter_session')?.value;
  const session = verifySession(token);
  console.log('[diag] middleware pathname:', pathname, 'token present:', !!token, 'session valid:', !!session, 'secret len:', (process.env.SESSION_SECRET || '').length);

  if (!session) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }

  // Platform admin routes require platform_owner role
  if (pathname.startsWith('/platform-admin') || pathname.startsWith('/api/platform-admin')) {
    if (session.role !== 'platform_owner') {
      return NextResponse.redirect(new URL('/dashboard', req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
