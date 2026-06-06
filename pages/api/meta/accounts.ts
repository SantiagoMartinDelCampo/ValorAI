/**
 * /api/meta/accounts
 * GET    — lista las cuentas de redes conectadas del usuario (sin exponer tokens)
 * DELETE — desconecta una cuenta (?id=...)
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { getServiceClient } from '@/lib/supabase';
import { isMetaConfigured } from '@/lib/meta';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  const db = getServiceClient();

  if (req.method === 'GET') {
    const { data, error } = await db
      .from('social_accounts')
      .select('id, page_id, page_name, ig_user_id, created_at')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[meta:accounts]', error.message);
      return res.status(500).json({ error: 'Error al cargar cuentas' });
    }
    return res.status(200).json({ ok: true, configured: isMetaConfigured(), data: data ?? [] });
  }

  if (req.method === 'DELETE') {
    const id = req.query.id as string;
    if (!id) return res.status(400).json({ error: 'id requerido' });
    const { error } = await db
      .from('social_accounts')
      .delete()
      .eq('id', id)
      .eq('user_id', session.user.id);
    if (error) return res.status(500).json({ error: 'Error al desconectar' });
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Método no permitido' });
}
