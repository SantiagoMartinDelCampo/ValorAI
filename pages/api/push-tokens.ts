/**
 * /api/push-tokens
 * POST   { token, platform } — registra el token de push del dispositivo
 * DELETE { token }           — lo elimina (logout)
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { getApiSession } from '@/lib/api-auth';
import { getReqT } from '@/lib/api-locale';
import { isExpoPushToken } from '@/lib/push';
import { getServiceClient } from '@/lib/supabase';

const Schema = z.object({
  token: z.string().max(200).refine(isExpoPushToken, 'Token inválido'),
  platform: z.enum(['ios', 'android']).optional(),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    return res.status(405).json({ error: tt('Método no permitido') });
  }

  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: tt('No autenticado') });
  }

  const parsed = Schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
  }

  const db = getServiceClient();
  const { token, platform } = parsed.data;

  const { error } =
    req.method === 'POST'
      ? await db.from('push_tokens').upsert(
          { token, user_id: session.user.id, platform: platform ?? null, updated_at: new Date().toISOString() },
          { onConflict: 'token' }
        )
      : await db.from('push_tokens').delete().eq('token', token).eq('user_id', session.user.id);

  if (error) {
    console.error('[push-tokens]', error.message);
    return res.status(500).json({ error: tt('Error interno. Intenta de nuevo.') });
  }
  return res.status(200).json({ ok: true });
}
