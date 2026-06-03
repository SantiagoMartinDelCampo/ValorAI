/**
 * /api/leads
 * GET  → lista de leads del usuario autenticado (filtrable por status)
 * POST → crea un nuevo lead
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import { getServiceClient } from '@/lib/supabase';

// ─── Validación ───────────────────────────────────────────────────────────────
const CreateSchema = z.object({
  name:          z.string().min(2, 'Nombre requerido').max(200),
  email:         z.string().email('Email inválido').optional().nullable(),
  phone:         z.string().max(30).optional().nullable(),
  source:        z.enum(['whatsapp', 'web', 'manual', 'referido']).default('manual'),
  status:        z.enum(['nuevo', 'contactado', 'visita', 'oferta', 'cerrado', 'perdido']).default('nuevo'),
  budget_min:    z.number().positive().optional().nullable(),
  budget_max:    z.number().positive().optional().nullable(),
  property_type: z.enum(['casa', 'depto', 'local', 'terreno', 'oficina']).optional().nullable(),
  notes:         z.string().max(3000).optional().nullable(),
  score:         z.number().int().min(0).max(100).default(0),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  const db = getServiceClient();

  // ── GET: Lista de leads ───────────────────────────────────────────────────
  if (req.method === 'GET') {
    const { status } = req.query;

    let query = db
      .from('leads')
      .select('*')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });

    if (status && typeof status === 'string') {
      query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) {
      console.error('[leads:GET]', error.message);
      return res.status(500).json({ error: 'Error al obtener leads' });
    }

    return res.status(200).json({ ok: true, data });
  }

  // ── POST: Crear lead ──────────────────────────────────────────────────────
  if (req.method === 'POST') {
    const parsed = CreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.errors[0]?.message ?? 'Datos inválidos',
      });
    }

    const { data: lead, error } = await db
      .from('leads')
      .insert({ user_id: session.user.id, ...parsed.data })
      .select()
      .single();

    if (error) {
      console.error('[leads:POST]', error.message);
      return res.status(500).json({ error: 'Error al crear lead' });
    }

    return res.status(201).json({ ok: true, data: lead });
  }

  return res.status(405).json({ error: 'Método no permitido' });
}
