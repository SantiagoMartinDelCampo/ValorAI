/**
 * middleware.ts
 *
 * 1. Autenticación — protege /dashboard, /valuations, /crm, /settings
 * 2. Rate limiting por IP — protege endpoints de IA contra abuso
 *
 * RATE LIMITS (por IP, ventana deslizante de 60 segundos):
 * - /api/valuations/[id]/estimate  max 3 requests/min
 * - /api/valuations/[id]/describe  max 3 requests/min
 * - /api/valuations                max 30 requests/min
 * - /api/leads                     max 30 requests/min
 * - Resto de la app                sin limite adicional
 *
 * NOTA: El rate limiter usa un Map en memoria — funciona en desarrollo y en
 * Vercel Edge Runtime (cada instancia tiene su propio mapa). Para producción
 * de alta escala, reemplazar con Upstash Redis.
 */
import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// ─── Rate limiter en memoria ──────────────────────────────────────────────────
// Estructura: Map<key, { count: number; windowStart: number }>
const rateLimitStore = new Map<string, { count: number; windowStart: number }>();

const RATE_LIMITS: { pattern: RegExp; limit: number; windowMs: number }[] = [
  // Endpoints de IA — muy restrictivos
  {
    pattern: /^\/api\/valuations\/[^/]+\/estimate$/,
    limit: 3,
    windowMs: 60_000, // 3 por minuto
  },
  {
    pattern: /^\/api\/valuations\/[^/]+\/describe$/,
    limit: 3,
    windowMs: 60_000,
  },
  // Endpoints de fotos — restricción media
  {
    pattern: /^\/api\/valuations\/[^/]+\/photos$/,
    limit: 10,
    windowMs: 60_000,
  },
  // CRUD general — permisivo
  {
    pattern: /^\/api\/valuations/,
    limit: 30,
    windowMs: 60_000,
  },
  {
    pattern: /^\/api\/leads/,
    limit: 30,
    windowMs: 60_000,
  },
];

function checkRateLimit(ip: string, path: string): { allowed: boolean; retryAfter?: number } {
  const rule = RATE_LIMITS.find(r => r.pattern.test(path));
  if (!rule) return { allowed: true };

  const key = `${ip}:${path}`;
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  if (!entry || now - entry.windowStart > rule.windowMs) {
    // Nueva ventana
    rateLimitStore.set(key, { count: 1, windowStart: now });
    return { allowed: true };
  }

  if (entry.count >= rule.limit) {
    const retryAfter = Math.ceil((rule.windowMs - (now - entry.windowStart)) / 1000);
    return { allowed: false, retryAfter };
  }

  entry.count++;
  return { allowed: true };
}

// Limpiar entradas expiradas cada 5 minutos para evitar memory leak
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    const MAX_AGE = 5 * 60_000;
    rateLimitStore.forEach((entry, key) => {
      if (now - entry.windowStart > MAX_AGE) rateLimitStore.delete(key);
    });
  }, 5 * 60_000);
}

// ─── Middleware principal ─────────────────────────────────────────────────────
export default withAuth(
  function middleware(req: NextRequest) {
    // Rate limiting — aplica solo a /api/*
    if (req.nextUrl.pathname.startsWith('/api/')) {
      const ip =
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
        req.headers.get('x-real-ip') ??
        '127.0.0.1';

      const { allowed, retryAfter } = checkRateLimit(ip, req.nextUrl.pathname);

      if (!allowed) {
        return new NextResponse(
          JSON.stringify({
            error: 'Demasiadas solicitudes. Espera un momento antes de intentar de nuevo.',
            retryAfter,
          }),
          {
            status: 429,
            headers: {
              'Content-Type': 'application/json',
              'Retry-After': String(retryAfter ?? 60),
              'X-RateLimit-Limit': '3',
              'X-RateLimit-Remaining': '0',
            },
          }
        );
      }
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      // Solo forzar auth en rutas de la app (no en /api — esas verifican con getServerSession)
      authorized: ({ token, req }) => {
        const isAppRoute = ['/dashboard', '/valuations', '/crm', '/settings'].some(
          route => req.nextUrl.pathname.startsWith(route)
        );
        if (isAppRoute) return !!token;
        return true; // /api routes verifican auth internamente
      },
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
    '/api/valuations/:path*',
    '/api/leads/:path*',
  ],
};
