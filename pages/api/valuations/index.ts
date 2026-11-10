/**
 * /api/valuations
 * GET  → lista de valuaciones del usuario autenticado
 * POST → crea una nueva valuación (draft)
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { z } from 'zod';
import { getServiceClient } from '@/lib/supabase';

// ─── Validación del body para crear valuación ────────────────────────────────
const CreateSchema = z.object({
  operation_type: z.enum(['venta', 'renta']).default('venta'),
  address:       z.string().min(5, 'Dirección muy corta').max(300),
  city:          z.string().min(2).max(100),
  state:         z.string().min(2).max(100).default('CDMX'),
  property_type: z.enum(['casa', 'depto', 'local', 'terreno', 'oficina']).default('casa'),
  sqm_total:     z.number().positive('m² requeridos').max(100_000),
  sqm_built:     z.number().positive().max(100_000).optional().nullable(),
  bedrooms:      z.number().int().min(0).max(50).optional().nullable(),
  bathrooms:     z.number().min(0).max(50).optional().nullable(),
  parking:       z.number().int().min(0).max(20).default(0),
  age_years:     z.number().int().min(0).max(200).optional().nullable(),
  condition:     z.enum(['nuevo', 'excelente', 'bueno', 'regular', 'malo']).default('bueno'),
  amenities:     z.array(z.string()).default([]),
  notes:         z.string().max(2000).optional().nullable(),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: tt('No autenticado') });
  }

  const db = getServiceClient();

  // ── GET: Lista de valuaciones ─────────────────────────────────────────────
  if (req.method === 'GET') {
    const page  = Math.max(1, parseInt((req.query.page as string) ?? '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) ?? '20', 10)));
    const from  = (page - 1) * limit;

    const { data, error, count } = await db
      .from('valuations')
      .select('*', { count: 'exact' })
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })
      .range(from, from + limit - 1);

    if (error) {
      console.error('[valuations:GET]', error.message);
      return res.status(500).json({ error: tt('Error al obtener valuaciones') });
    }

    return res.status(200).json({
      ok: true,
      data,
      pagination: { page, limit, total: count ?? 0 },
    });
  }

  // ── POST: Crear nueva valuación ───────────────────────────────────────────
  if (req.method === 'POST') {
    const parsed = CreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Datos inválidos',
      });
    }

    const { data: valuation, error } = await db
      .from('valuations')
      .insert({
        user_id: session.user.id,
        ...parsed.data,
        status: 'draft',
      })
      .select()
      .single();

    if (error) {
      console.error('[valuations:POST]', error.message);
      return res.status(500).json({ error: tt('Error al crear valuación') });
    }

    return res.status(201).json({ ok: true, data: valuation });
  }

  return res.status(405).json({ error: tt('Método no permitido') });
}
