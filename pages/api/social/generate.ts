/**
 * /api/social/generate
 * POST { valuationId, platform } → { ok, message }
 * Redacta el texto de la publicación con IA a partir de los datos de la valuación.
 *
 * SEGURIDAD: sesión · ownership · plan de pago (Redes no está en el trial).
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { getApiSession } from '@/lib/api-auth';
import { getReqT } from '@/lib/api-locale';
import { generateText, getTextModel } from '@/lib/gemini';
import { buildSocialPrompt, cleanSocialCopy } from '@/lib/social-copy';
import { getServiceClient } from '@/lib/supabase';
import type { Valuation } from '@/lib/types';

const Schema = z.object({
  valuationId: z.string().uuid(),
  platform: z.enum(['facebook', 'instagram']),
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
    return res.status(400).json({ error: tt('Datos inválidos') });
  }

  const db = getServiceClient();
  const [{ data: user }, { data: valuation }] = await Promise.all([
    db.from('users').select('plan').eq('id', session.user.id).single(),
    db.from('valuations').select('*').eq('id', parsed.data.valuationId).eq('user_id', session.user.id).single(),
  ]);

  if (!user || user.plan === 'trial') {
    return res.status(403).json({ error: tt('Publicar en redes está disponible desde el plan Starter.') });
  }
  if (!valuation) {
    return res.status(404).json({ error: tt('Valuación no encontrada') });
  }

  const locale = req.cookies['NEXT_LOCALE'] === 'en' ? 'en' : 'es';

  try {
    const raw = await generateText(
      getTextModel,
      buildSocialPrompt(valuation as Valuation, parsed.data.platform, locale),
      { label: 'social-copy', attempts: 2 },
    );
    const message = cleanSocialCopy(raw);
    if (!message) throw new Error('Respuesta vacía');
    return res.status(200).json({ ok: true, message });
  } catch (err) {
    console.error('[social/generate]', err instanceof Error ? err.message : err);
    return res.status(502).json({ error: tt('No se pudo generar el texto. Intenta de nuevo.') });
  }
}
