/**
 * /api/meta/connect
 * GET — Inicia el OAuth de Meta: redirige al diálogo de login de Facebook.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { isMetaConfigured, getOAuthUrl, signState } from '@/lib/meta';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ error: 'No autenticado' });
  }
  if (!isMetaConfigured()) {
    return res.status(503).json({ error: 'Meta no está configurado en el servidor.' });
  }

  const url = getOAuthUrl(signState(session.user.id));
  return res.redirect(url);
}
