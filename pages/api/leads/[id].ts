/**
 * /api/leads/[id]
 * GET    → detalle de un lead
 * PATCH  → actualiza campos (incluyendo status para mover columnas Kanban)
 * DELETE → elimina el lead
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { z } from 'zod';
import { getServiceClient } from '@/lib/supabase';

const PatchSchema = z.object({
  name:          z.string().min(2).max(200).optional(),
  email:         z.string().email().nullable().optional(),
  phone:         z.string().max(30).nullable().optional(),
  source:        z.enum(['whatsapp', 'web', 'manual', 'referido']).optional(),
  status:        z.enum(['nuevo', 'contactado', 'visita', 'oferta', 'cerrado', 'perdido']).optional(),
  budget_min:    z.number().positive().nullable().optional(),
  budget_max:    z.number().positive().nullable().optional(),
  property_type: z.enum(['casa', 'depto', 'local', 'terreno', 'oficina']).nullable().optional(),
  notes:         z.string().max(3000).nullable().optional(),
  score:         z.number().int().min(0).max(100).optional(),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: tt('No autenticado') });
  }

  const { id } = req.query as { id: string };
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: tt('ID inválido') });
  }

  const db = getServiceClient();

  // Verificar propiedad
  const { data: existing, error: fetchError } = await db
    .from('leads')
    .select('*')
    .eq('id', id)
    .eq('user_id', session.user.id)
    .single();

  if (fetchError || !existing) {
    return res.status(404).json({ error: tt('Lead no encontrado') });
  }

  // ── GET ───────────────────────────────────────────────────────────────────
  if (req.method === 'GET') {
    return res.status(200).json({ ok: true, data: existing });
  }

  // ── PATCH ─────────────────────────────────────────────────────────────────
  if (req.method === 'PATCH') {
    const parsed = PatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Datos inválidos',
      });
    }

    const { data: updated, error: updateError } = await db
      .from('leads')
      .update(parsed.data)
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      console.error('[leads:PATCH]', updateError.message);
      return res.status(500).json({ error: tt('Error al actualizar lead') });
    }

    // Lead cerrado o perdido → cancela follow-ups pendientes
    if (parsed.data.status === 'cerrado' || parsed.data.status === 'perdido') {
      await db.from('follow_up_jobs').update({ status: 'canceled' }).eq('lead_id', id).eq('status', 'pending');
    }

    return res.status(200).json({ ok: true, data: updated });
  }

  // ── DELETE ────────────────────────────────────────────────────────────────
  if (req.method === 'DELETE') {
    const { error: deleteError } = await db
      .from('leads')
      .delete()
      .eq('id', id);

    if (deleteError) {
      console.error('[leads:DELETE]', deleteError.message);
      return res.status(500).json({ error: tt('Error al eliminar lead') });
    }

    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: tt('Método no permitido') });
}
