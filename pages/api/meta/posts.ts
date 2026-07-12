/**
 * /api/meta/posts
 * GET — historial de publicaciones del usuario (para revisar).
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { getServiceClient } from '@/lib/supabase';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'GET') {
    return res.status(405).json({ error: tt('Método no permitido') });
  }

  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: tt('No autenticado') });
  }

  const db = getServiceClient();
  const { data, error } = await db
    .from('social_posts')
    .select('id, valuation_id, provider, platform_post_id, permalink, message, status, error, created_at')
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    console.error('[meta:posts]', error.message);
    return res.status(500).json({ error: tt('Error al cargar publicaciones') });
  }
  return res.status(200).json({ ok: true, data: data ?? [] });
}
