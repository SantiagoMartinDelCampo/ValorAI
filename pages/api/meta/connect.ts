/**
 * /api/meta/connect
 * GET — Inicia el OAuth de Meta: redirige al diálogo de login de Facebook.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { t as tt } from '@/lib/i18n';
import { getApiSession } from '@/lib/api-auth';
import { isMetaConfigured, getOAuthUrl, signState } from '@/lib/meta';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: tt('No autenticado') });
  }
  if (!isMetaConfigured()) {
    return res.status(503).json({ error: tt('Meta no está configurado en el servidor.') });
  }

  const url = getOAuthUrl(signState(session.user.id));
  return res.redirect(url);
}
