/**
 * /api/meta/publish
 * POST { valuationId, accountId, platforms, message } — publica una valuación
 * en Facebook y/o Instagram usando la cuenta conectada.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { z } from 'zod';
import { getServiceClient } from '@/lib/supabase';
import { checkAndIncrementUsage } from '@/lib/usage';
import { publishToFacebook, publishToInstagram } from '@/lib/meta';

const Schema = z.object({
  valuationId: z.string().uuid(),
  accountId:   z.string().uuid(),
  platforms:   z.array(z.enum(['facebook', 'instagram'])).min(1, 'Elige al menos una red'),
  message:     z.string().min(1, 'El texto no puede estar vacío').max(2200),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'POST') {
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
  const { valuationId, accountId, platforms, message } = parsed.data;
  const db = getServiceClient();

  // Ownership: valuación
  const { data: valuation } = await db
    .from('valuations')
    .select('id, photos')
    .eq('id', valuationId)
    .eq('user_id', session.user.id)
    .single();
  if (!valuation) return res.status(404).json({ error: tt('Valuación no encontrada') });

  // Ownership: cuenta conectada (con token)
  const { data: account } = await db
    .from('social_accounts')
    .select('id, page_id, ig_user_id, access_token')
    .eq('id', accountId)
    .eq('user_id', session.user.id)
    .single();
  if (!account) return res.status(404).json({ error: tt('Cuenta de red no encontrada') });

  // Gate por plan (incrementa atómicamente). 1 publicación = 1 unidad, sin importar redes.
  let usage;
  try {
    usage = await checkAndIncrementUsage(session.user.id, 'social_publish');
  } catch (err) {
    console.error('[meta:publish] usage error:', err);
    return res.status(500).json({ error: tt('Error al verificar límite de uso') });
  }
  if (!usage.allowed) {
    return res.status(usage.limit === 0 ? 403 : 429).json({
      error: usage.limit === 0
        ? 'Publicar en redes está disponible a partir del plan Starter.'
        : tt('Alcanzaste tu límite de {n} publicaciones este mes.', { n: usage.limit }),
      plan: usage.plan,
      limit: usage.limit,
      resetAt: usage.resetAt,
      upgrade: true,
    });
  }

  const photos: string[] = Array.isArray(valuation.photos) ? valuation.photos : [];
  const imageUrl = photos[0];

  const results: Record<string, { ok: boolean; postId?: string; error?: string }> = {};

  for (const platform of platforms) {
    let result;
    if (platform === 'facebook') {
      result = await publishToFacebook(account.page_id, account.access_token, message, imageUrl);
    } else {
      if (!account.ig_user_id) { results.instagram = { ok: false, error: tt('No hay cuenta de Instagram ligada a esta Página.') }; continue; }
      if (!imageUrl) { results.instagram = { ok: false, error: tt('Instagram requiere al menos una foto en la valuación.') }; continue; }
      result = await publishToInstagram(account.ig_user_id, account.access_token, imageUrl, message);
    }

    results[platform] = { ok: result.ok, postId: result.postId, error: result.error };

    await db.from('social_posts').insert({
      user_id:          session.user.id,
      valuation_id:     valuationId,
      provider:         platform,
      platform_post_id: result.postId ?? null,
      permalink:        result.permalink ?? null,
      message,
      status:           result.ok ? 'published' : 'failed',
      error:            result.ok ? null : (result.error ?? 'Error'),
    });
  }

  const anyOk = Object.values(results).some(r => r.ok);
  return res.status(anyOk ? 200 : 502).json({ ok: anyOk, results });
}
