/**
 * /api/auth/reset-password
 * POST — Valida el token de reseteo y actualiza la contraseña.
 *
 * SEGURIDAD:
 * - El token debe existir, no estar expirado y tener identifier "reset:<email>"
 * - El token se consume (se elimina) tras un reseteo exitoso
 * - Hash bcrypt de 12 rounds, consistente con register/change-password
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { getServiceClient } from '@/lib/supabase';

const Schema = z.object({
  token:    z.string().min(1, 'Token requerido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: tt('Método no permitido') });
  }

  const parsed = Schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
  }

  const { token, password } = parsed.data;
  const db = getServiceClient();

  const { data: row } = await db
    .from('verification_tokens')
    .select('identifier, token, expires')
    .eq('token', token)
    .single();

  if (!row || !row.identifier.startsWith('reset:')) {
    return res.status(400).json({ error: tt('El enlace es inválido o ya fue utilizado.') });
  }

  if (new Date(row.expires).getTime() < Date.now()) {
    await db.from('verification_tokens').delete().eq('token', token);
    return res.status(400).json({ error: tt('El enlace expiró. Solicita uno nuevo.') });
  }

  const email = row.identifier.slice('reset:'.length);
  const password_hash = await bcrypt.hash(password, 12);

  const { error: updateErr } = await db
    .from('users')
    .update({ password_hash })
    .eq('email', email);

  if (updateErr) {
    console.error('[reset-password]', updateErr.message);
    return res.status(500).json({ error: tt('No se pudo actualizar la contraseña. Intenta de nuevo.') });
  }

  // Consumir el token (y limpiar cualquier otro del mismo usuario)
  await db.from('verification_tokens').delete().eq('identifier', row.identifier);

  return res.status(200).json({ ok: true });
}
