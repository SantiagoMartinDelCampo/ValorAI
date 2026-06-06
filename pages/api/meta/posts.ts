/**
 * /api/meta/posts
 * GET — historial de publicaciones del usuario (para revisar).
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { getServiceClient } from '@/lib/supabase';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ error: 'No autenticado' });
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
    return res.status(500).json({ error: 'Error al cargar publicaciones' });
  }
  return res.status(200).json({ ok: true, data: data ?? [] });
}
