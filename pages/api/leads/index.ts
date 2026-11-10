/**
 * /api/leads
 * GET  → lista de leads del usuario autenticado (filtrable por status)
 * POST → crea un nuevo lead
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { z } from 'zod';
import { getServiceClient } from '@/lib/supabase';
import { PLAN_LIMITS } from '@/lib/usage';
import type { PlanKey } from '@/lib/usage';
import { FOLLOWUP_SEQUENCE } from '@/lib/followups';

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
  const tt = getReqT(req);
  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: tt('No autenticado') });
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
      return res.status(500).json({ error: tt('Error al obtener leads') });
    }

    return res.status(200).json({ ok: true, data });
  }

  // ── POST: Crear lead ──────────────────────────────────────────────────────
  if (req.method === 'POST') {
    const parsed = CreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Datos inválidos',
      });
    }

    // Verificar límite de leads del plan
    const { data: userRow } = await db
      .from('users')
      .select('plan, follow_up_enabled')
      .eq('id', session.user.id)
      .single();

    const plan = ((userRow?.plan as PlanKey) ?? 'trial');
    const leadsLimit = PLAN_LIMITS[plan].leads as number;

    const { count: leadsCount } = await db
      .from('leads')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', session.user.id);

    if ((leadsCount ?? 0) >= leadsLimit) {
      return res.status(429).json({
        error: tt('Alcanzaste el límite de {n} leads de tu plan.', { n: leadsLimit }),
        limit: leadsLimit,
        plan,
      });
    }

    const { data: lead, error } = await db
      .from('leads')
      .insert({ user_id: session.user.id, ...parsed.data })
      .select()
      .single();

    if (error) {
      console.error('[leads:POST]', error.message);
      return res.status(500).json({ error: tt('Error al crear lead') });
    }

    // Enrolar en follow-up automático (Pro+ con toggle activo y lead con email)
    if ((plan === 'pro' || plan === 'agencia') && (userRow as any)?.follow_up_enabled && lead.email) {
      const now = Date.now();
      const jobs = FOLLOWUP_SEQUENCE.map((step, i) => ({
        user_id:      session.user.id,
        lead_id:      lead.id,
        step_index:   i,
        channel:      'email',
        scheduled_at: new Date(now + step.dayOffset * 24 * 60 * 60 * 1000).toISOString(),
        status:       'pending',
      }));
      const { error: enrollErr } = await db.from('follow_up_jobs').insert(jobs);
      if (enrollErr) console.error('[leads:POST] follow-up enroll error:', enrollErr.message);
    }

    return res.status(201).json({ ok: true, data: lead });
  }

  return res.status(405).json({ error: tt('Método no permitido') });
}
