/**
 * /api/profile
 * GET  → devuelve el perfil completo del usuario autenticado
 * PATCH → actualiza campos editables del perfil
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { z } from 'zod';
import { getServiceClient } from '@/lib/supabase';

const PatchSchema = z.object({
  name:                 z.string().min(1).max(100).optional(),
  phone:                z.string().max(30).optional().nullable(),
  company:              z.string().max(100).optional().nullable(),
  city:                 z.string().max(100).optional().nullable(),
  onboarding_dismissed: z.boolean().optional(),
  email_notifications:  z.boolean().optional(),
  whatsapp_bot_enabled: z.boolean().optional(),
  follow_up_enabled:    z.boolean().optional(),
}).strict();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ ok: false, error: tt('No autenticado') });
  }

  const db = getServiceClient();
  const userId = session.user.id;

  // ── GET ───────────────────────────────────────────────────────────────────
  if (req.method === 'GET') {
    const { data, error } = await db
      .from('users')
      .select('id, name, email, phone, company, city, plan, onboarding_dismissed, email_notifications, whatsapp_bot_enabled, follow_up_enabled, created_at')
      .eq('id', userId)
      .single();

    if (error || !data) {
      console.error('[profile:GET]', error?.message, error?.details);
      return res.status(500).json({ ok: false, error: tt('Error al obtener perfil') });
    }

    return res.status(200).json({ ok: true, data });
  }

  // ── PATCH ─────────────────────────────────────────────────────────────────
  if (req.method === 'PATCH') {
    const parsed = PatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: parsed.error.errors[0]?.message ?? 'Datos inválidos' });
    }

    const updates = parsed.data;
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ ok: false, error: 'No hay campos para actualizar' });
    }

    // updated_at lo maneja el trigger automáticamente — no lo enviamos manualmente
    const { data, error } = await db
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select('id, name, email, phone, company, city, plan, onboarding_dismissed, email_notifications, whatsapp_bot_enabled, follow_up_enabled')
      .single();

    if (error || !data) {
      console.error('[profile:PATCH] error:', error?.message, '| details:', error?.details, '| hint:', error?.hint);
      return res.status(500).json({ ok: false, error: tt('Error al actualizar perfil') });
    }

    return res.status(200).json({ ok: true, data });
  }

  return res.status(405).json({ ok: false, error: tt('Método no permitido') });
}
