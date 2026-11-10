/**
 * /api/change-password
 * POST — Cambia la contraseña del usuario autenticado.
 *        Requiere la contraseña actual para confirmar identidad.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { getServiceClient } from '@/lib/supabase';

const Schema = z.object({
  currentPassword: z.string().min(1, 'Contraseña actual requerida'),
  newPassword:     z.string().min(8, 'La nueva contraseña debe tener al menos 8 caracteres'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: tt('Método no permitido') });
  }

  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ ok: false, error: tt('No autenticado') });
  }

  const parsed = Schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
  }

  const { currentPassword, newPassword } = parsed.data;

  const db = getServiceClient();

  const { data: user, error: fetchErr } = await db
    .from('users')
    .select('password_hash')
    .eq('id', session.user.id)
    .single();

  if (fetchErr || !user) {
    return res.status(500).json({ ok: false, error: tt('Error al verificar usuario') });
  }

  if (!user.password_hash) {
    return res.status(400).json({ ok: false, error: tt('Esta cuenta no tiene contraseña configurada (acceso con Google).') });
  }

  const valid = await bcrypt.compare(currentPassword, user.password_hash);
  if (!valid) {
    return res.status(400).json({ ok: false, error: tt('La contraseña actual no es correcta.') });
  }

  const newHash = await bcrypt.hash(newPassword, 12);

  const { error: updateErr } = await db
    .from('users')
    .update({ password_hash: newHash })
    .eq('id', session.user.id);

  if (updateErr) {
    console.error('[change-password]', updateErr.message);
    return res.status(500).json({ ok: false, error: tt('Error al actualizar contraseña') });
  }

  return res.status(200).json({ ok: true });
}
