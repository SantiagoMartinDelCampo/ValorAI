/**
 * /api/delete-account
 * DELETE — Elimina permanentemente la cuenta del usuario autenticado.
 *          Requiere confirmación con contraseña.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import bcrypt from 'bcryptjs';
import { getServiceClient } from '@/lib/supabase';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'DELETE') {
    return res.status(405).json({ ok: false, error: tt('Método no permitido') });
  }

  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ ok: false, error: tt('No autenticado') });
  }

  const { password } = req.body ?? {};
  if (!password) {
    return res.status(400).json({ ok: false, error: tt('Se requiere confirmación con contraseña') });
  }

  const db = getServiceClient();

  const { data: user, error: fetchErr } = await db
    .from('users')
    .select('password_hash')
    .eq('id', session.user.id)
    .single();

  if (fetchErr || !user) {
    return res.status(500).json({ ok: false, error: tt('Error al verificar usuario') });
  }

  // Verificar contraseña si el usuario tiene una
  if (user.password_hash) {
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(400).json({ ok: false, error: tt('Contraseña incorrecta') });
    }
  }

  // Eliminar en cascada (accounts, sessions, leads, valuations — todos tienen ON DELETE CASCADE)
  const { error: deleteErr } = await db
    .from('users')
    .delete()
    .eq('id', session.user.id);

  if (deleteErr) {
    console.error('[delete-account]', deleteErr.message);
    return res.status(500).json({ ok: false, error: tt('Error al eliminar cuenta') });
  }

  return res.status(200).json({ ok: true });
}
