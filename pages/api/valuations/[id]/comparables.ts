/**
 * /api/valuations/[id]/comparables
 *
 * GET    → lista los comparables de la valuación
 * POST   → agrega un comparable
 * DELETE → elimina un comparable (?compId=)
 *
 * SEGURIDAD:
 * - Requiere sesión NextAuth válida
 * - Verifica ownership de la valuación (user_id)
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { z } from 'zod';
import { getServiceClient } from '@/lib/supabase';

const MAX_COMPARABLES = 10;

const CompSchema = z.object({
  address:   z.string().min(3).max(300),
  source:    z.string().max(100).nullable().optional(),
  url:       z.string().url().max(500).nullable().optional().or(z.literal('').transform(() => null)),
  price:     z.number().positive().max(10_000_000_000),
  sqm:       z.number().positive().max(100_000).nullable().optional(),
  bedrooms:  z.number().int().min(0).max(50).nullable().optional(),
  bathrooms: z.number().min(0).max(50).nullable().optional(),
  notes:     z.string().max(1000).nullable().optional(),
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

  // Ownership de la valuación
  const { data: valuation, error: fetchError } = await db
    .from('valuations')
    .select('id')
    .eq('id', id)
    .eq('user_id', session.user.id)
    .single();

  if (fetchError || !valuation) {
    return res.status(404).json({ error: tt('Valuación no encontrada') });
  }

  // ── GET ─────────────────────────────────────────────────────────────────
  if (req.method === 'GET') {
    const { data, error } = await db
      .from('comparables')
      .select('*')
      .eq('valuation_id', id)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('[comparables:GET]', error.message);
      return res.status(500).json({ error: tt('Error al cargar comparables') });
    }
    return res.status(200).json({ ok: true, data });
  }

  // ── POST ────────────────────────────────────────────────────────────────
  if (req.method === 'POST') {
    const parsed = CompSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.errors[0]?.message ?? 'Datos inválidos',
      });
    }

    const { count } = await db
      .from('comparables')
      .select('id', { count: 'exact', head: true })
      .eq('valuation_id', id);

    if ((count ?? 0) >= MAX_COMPARABLES) {
      return res.status(400).json({ error: `Máximo ${MAX_COMPARABLES} comparables por valuación` });
    }

    const { data, error } = await db
      .from('comparables')
      .insert({ ...parsed.data, valuation_id: id, user_id: session.user.id })
      .select()
      .single();

    if (error) {
      console.error('[comparables:POST]', error.message);
      return res.status(500).json({ error: tt('Error al guardar comparable') });
    }
    return res.status(201).json({ ok: true, data });
  }

  // ── DELETE ──────────────────────────────────────────────────────────────
  if (req.method === 'DELETE') {
    const { compId } = req.query as { compId?: string };
    if (!compId) {
      return res.status(400).json({ error: tt('compId requerido') });
    }

    const { error } = await db
      .from('comparables')
      .delete()
      .eq('id', compId)
      .eq('valuation_id', id)
      .eq('user_id', session.user.id);

    if (error) {
      console.error('[comparables:DELETE]', error.message);
      return res.status(500).json({ error: tt('Error al eliminar comparable') });
    }
    return res.status(200).json({ ok: true });
  }

  res.setHeader('Allow', 'GET, POST, DELETE');
  return res.status(405).json({ error: tt('Método no permitido') });
}
