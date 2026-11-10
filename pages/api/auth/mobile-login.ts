/**
 * /api/auth/mobile-login
 * POST { email, password } → { ok, token, user }
 *
 * Login para la app móvil: valida credenciales (misma lógica que el
 * CredentialsProvider web) y devuelve un JWT de NextAuth para usar como
 * Bearer token contra los API routes (ver lib/api-auth.ts).
 *
 * SEGURIDAD:
 * - Mensaje genérico ante credenciales inválidas (sin enumeración)
 * - Mismo secreto y expiración (30 días) que la sesión web
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { encode } from 'next-auth/jwt';
import { getServiceClient } from '@/lib/supabase';

const Schema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(1, 'Contraseña requerida'),
});

const MAX_AGE = 30 * 24 * 60 * 60; // 30 días, igual que la web

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: tt('Método no permitido') });
  }

  const parsed = Schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
  }

  const email = parsed.data.email.trim().toLowerCase();
  const db = getServiceClient();

  const { data: user } = await db
    .from('users')
    .select('id, email, name, password_hash, role, plan')
    .eq('email', email)
    .single();

  if (!user?.password_hash) {
    return res.status(401).json({ error: tt('Email o contraseña incorrectos') });
  }

  const valid = await bcrypt.compare(parsed.data.password, user.password_hash);
  if (!valid) {
    return res.status(401).json({ error: tt('Email o contraseña incorrectos') });
  }

  const token = await encode({
    token: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role ?? 'agent',
      plan: user.plan ?? 'trial',
    },
    secret: process.env.NEXTAUTH_SECRET!,
    maxAge: MAX_AGE,
  });

  return res.status(200).json({
    ok: true,
    token,
    expiresIn: MAX_AGE,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      plan: user.plan ?? 'trial',
    },
  });
}
