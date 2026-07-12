/**
 * /api/auth/forgot-password
 * POST — Genera un token de reseteo y envía el email con el enlace.
 *
 * SEGURIDAD:
 * - Respuesta genérica siempre (no revela si el email existe → evita enumeración)
 * - Token aleatorio de 256 bits, expira en 1 hora
 * - Se almacena en verification_tokens con identifier "reset:<email>"
 * - Solo cuentas con contraseña (no las de Google) reciben el enlace
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { z } from 'zod';
import { randomBytes } from 'crypto';
import { getServiceClient } from '@/lib/supabase';
import { sendPasswordResetEmail } from '@/lib/email';

const Schema = z.object({
  email: z.string().email('Email inválido'),
});

const GENERIC_OK = {
  ok: true,
  message: 'Si existe una cuenta con ese email, te enviamos un enlace para restablecer tu contraseña.',
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: tt('Método no permitido') });
  }

  const parsed = Schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message ?? 'Datos inválidos' });
  }

  const email = parsed.data.email.trim().toLowerCase();
  const db = getServiceClient();

  try {
    const { data: user } = await db
      .from('users')
      .select('id, password_hash')
      .eq('email', email)
      .single();

    // Solo enviamos el enlace si la cuenta existe y usa contraseña.
    // En cualquier otro caso devolvemos la misma respuesta genérica.
    if (user?.password_hash) {
      const identifier = `reset:${email}`;
      const token = randomBytes(32).toString('hex');
      const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hora

      // Invalida tokens previos de este usuario antes de crear uno nuevo
      await db.from('verification_tokens').delete().eq('identifier', identifier);
      await db.from('verification_tokens').insert({ identifier, token, expires });

      const baseUrl = process.env.NEXTAUTH_URL ?? `https://${req.headers.host}`;
      const resetUrl = `${baseUrl}/auth/reset-password?token=${token}`;

      await sendPasswordResetEmail(email, resetUrl);
    }
  } catch (err) {
    console.error('[forgot-password]', err instanceof Error ? err.message : err);
    // No revelamos el fallo al cliente — respuesta genérica.
  }

  return res.status(200).json(GENERIC_OK);
}
