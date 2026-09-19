import type { NextApiRequest, NextApiResponse } from 'next';
import { getServiceClient } from '@/lib/supabase';
import { safeEqual } from '@/lib/secure-compare';

const ADMIN_SECRET = process.env.ADMIN_SECRET;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Bearer token auth
  const auth = req.headers.authorization ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;

  if (!ADMIN_SECRET || !token || !safeEqual(token, ADMIN_SECRET)) {
    return res.status(401).json({ error: 'No autorizado' });
  }

  const db = getServiceClient();

  const page = Math.max(1, parseInt(String(req.query.page ?? '1'), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? '50'), 10)));
  const status = req.query.status as string | undefined; // optional filter: pending | confirmed | unsubscribed

  let query = db
    .from('signups')
    .select('id, email, status, created_at, confirmed_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range((page - 1) * limit, page * limit - 1);

  if (status) query = query.eq('status', status);

  const { data, error, count } = await query;

  if (error) {
    console.error('[admin/signups] db error:', error.message);
    return res.status(500).json({ error: 'Error interno' });
  }

  return res.status(200).json({
    data,
    meta: { total: count, page, limit, pages: Math.ceil((count ?? 0) / limit) },
  });
}
