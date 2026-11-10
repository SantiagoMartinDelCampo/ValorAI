/**
 * /api/usage
 * GET — Devuelve el snapshot de uso actual del usuario autenticado.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { t as tt } from '@/lib/i18n';
import { getApiSession } from '@/lib/api-auth';
import { getCurrentUsage } from '@/lib/usage';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: tt('Método no permitido') });
  }

  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: tt('No autenticado') });
  }

  try {
    const usage = await getCurrentUsage(session.user.id);
    return res.status(200).json({ ok: true, data: usage });
  } catch (err) {
    console.error('[usage:GET]', err);
    return res.status(500).json({ error: tt('Error al obtener uso') });
  }
}
