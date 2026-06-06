/**
 * /api/usage
 * GET — Devuelve el snapshot de uso actual del usuario autenticado.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { getCurrentUsage } from '@/lib/usage';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  try {
    const usage = await getCurrentUsage(session.user.id);
    return res.status(200).json({ ok: true, data: usage });
  } catch (err) {
    console.error('[usage:GET]', err);
    return res.status(500).json({ error: 'Error al obtener uso' });
  }
}
