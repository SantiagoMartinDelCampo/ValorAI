/**
 * /api/valuations/[id]
 * GET    → detalle de una valuación
 * PATCH  → actualiza campos de la valuación
 * DELETE → elimina la valuación
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { z } from 'zod';
import { getServiceClient } from '@/lib/supabase';

const PatchSchema = z.object({
  title:         z.string().max(200).nullable().optional(),
  address:       z.string().min(5).max(300).optional(),
  city:          z.string().min(2).max(100).optional(),
  state:         z.string().min(2).max(100).optional(),
  property_type: z.enum(['casa', 'depto', 'local', 'terreno', 'oficina']).optional(),
  sqm_total:     z.number().positive().max(100_000).optional(),
  sqm_built:     z.number().positive().max(100_000).nullable().optional(),
  bedrooms:      z.number().int().min(0).max(50).nullable().optional(),
  bathrooms:     z.number().min(0).max(50).nullable().optional(),
  parking:       z.number().int().min(0).max(20).optional(),
  age_years:     z.number().int().min(0).max(200).nullable().optional(),
  condition:     z.enum(['nuevo', 'excelente', 'bueno', 'regular', 'malo']).optional(),
  amenities:     z.array(z.string()).optional(),
  notes:         z.string().max(2000).nullable().optional(),
  status:        z.enum(['draft', 'complete', 'shared']).optional(),
  ai_description: z.string().nullable().optional(),
  // Ajuste manual de precio por el agente
  price_estimate: z.number().positive().max(10_000_000_000).optional(),
  price_low:      z.number().positive().max(10_000_000_000).optional(),
  price_high:     z.number().positive().max(10_000_000_000).optional(),
  price_per_sqm:  z.number().positive().max(100_000_000).optional(),
  price_manually_edited: z.boolean().optional(),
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

  // Verificar que la valuación pertenezca al usuario
  const { data: existing, error: fetchError } = await db
    .from('valuations')
    .select('*')
    .eq('id', id)
    .eq('user_id', session.user.id)
    .single();

  if (fetchError || !existing) {
    return res.status(404).json({ error: tt('Valuación no encontrada') });
  }

  // ── GET ────────────────────────────────────────────────────────────────────
  if (req.method === 'GET') {
    return res.status(200).json({ ok: true, data: existing });
  }

  // ── PATCH ──────────────────────────────────────────────────────────────────
  if (req.method === 'PATCH') {
    const parsed = PatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Datos inválidos',
      });
    }

    const { data: updated, error: updateError } = await db
      .from('valuations')
      .update(parsed.data)
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      console.error('[valuations:PATCH]', updateError.message);
      return res.status(500).json({ error: tt('Error al actualizar valuación') });
    }

    return res.status(200).json({ ok: true, data: updated });
  }

  // ── DELETE ─────────────────────────────────────────────────────────────────
  if (req.method === 'DELETE') {
    const { error: deleteError } = await db
      .from('valuations')
      .delete()
      .eq('id', id);

    if (deleteError) {
      console.error('[valuations:DELETE]', deleteError.message);
      return res.status(500).json({ error: tt('Error al eliminar valuación') });
    }

    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: tt('Método no permitido') });
}
