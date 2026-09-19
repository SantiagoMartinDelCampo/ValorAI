/**
 * middleware.ts
 *
 * 1. Autenticación — protege las páginas de la app (ver PROTECTED_ROUTES).
 *    Los API routes verifican sesión internamente (getApiSession).
 * 2. Rate limiting por IP — auth, IA y CRUD (reglas en lib/rate-limit.ts).
 */
import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';

const PROTECTED_ROUTES = [
  '/dashboard',
  '/valuations',
  '/crm',
  '/settings',
  '/market',
  '/matching',
  '/social',
  '/documents',
  '/opportunities',
  '/admin',
];

function isProtected(pathname: string) {
  return PROTECTED_ROUTES.some(route => pathname === route || pathname.startsWith(`${route}/`));
}

function clientIp(req: NextRequest) {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    '127.0.0.1'
  );
}

export default withAuth(
  async function middleware(req: NextRequest) {
    const result = req.nextUrl.pathname.startsWith('/api/')
      ? await checkRateLimit(clientIp(req), req.nextUrl.pathname)
      : null;

    if (result && !result.allowed) {
      return NextResponse.json(
        {
          error: 'Demasiadas solicitudes. Espera un momento antes de intentar de nuevo.',
          retryAfter: result.retryAfter,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(result.retryAfter),
            'X-RateLimit-Limit': String(result.limit),
            'X-RateLimit-Remaining': '0',
          },
        }
      );
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token, req }) => (isProtected(req.nextUrl.pathname) ? !!token : true),
    },
    pages: {
      signIn: '/auth/login',
    },
  }
);

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/valuations/:path*',
    '/crm/:path*',
    '/settings/:path*',
    '/market/:path*',
    '/matching/:path*',
    '/social/:path*',
    '/documents/:path*',
    '/opportunities/:path*',
    '/admin/:path*',
    '/api/:path*',
  ],
};
