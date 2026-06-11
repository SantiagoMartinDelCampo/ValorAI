/**
 * lib/api-auth.ts
 * Sesión unificada para API routes: acepta la cookie de NextAuth (web)
 * o un Bearer token emitido por /api/auth/mobile-login (app móvil).
 *
 * El token móvil es el mismo JWT (JWE) de NextAuth, firmado con NEXTAUTH_SECRET,
 * por lo que comparte formato, claims (id, role, plan) y expiración con la web.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { decode } from 'next-auth/jwt';
import { authOptions } from '@/lib/auth';

export interface ApiSession {
  user: {
    id: string;
    email?: string | null;
    name?: string | null;
    role?: string;
    plan?: string;
  };
}

export async function getApiSession(
  req: NextApiRequest,
  res: NextApiResponse
): Promise<ApiSession | null> {
  const auth = req.headers.authorization;

  if (auth?.startsWith('Bearer ')) {
    try {
      const token = await decode({
        token: auth.slice(7),
        secret: process.env.NEXTAUTH_SECRET!,
      });
      if (token?.id) {
        return {
          user: {
            id: token.id as string,
            email: token.email ?? null,
            name: token.name ?? null,
            role: (token.role as string) ?? 'agent',
            plan: (token.plan as string) ?? 'trial',
          },
        };
      }
    } catch {
      // token inválido o expirado → no autenticado
    }
    return null;
  }

  return getServerSession(req, res, authOptions) as Promise<ApiSession | null>;
}
