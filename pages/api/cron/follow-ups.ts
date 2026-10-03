/**
 * /api/cron/follow-ups
 * Ejecutado por Vercel Cron (ver vercel.json). Envía los follow-ups vencidos.
 *
 * SEGURIDAD: protegido por CRON_SECRET (Authorization: Bearer ...).
 * Vercel Cron envía ese header automáticamente cuando CRON_SECRET está configurado.
 *
 * CONDICIONES DE PARO: salta el job si el lead se cerró/perdió o ya no tiene email.
 * (La cancelación proactiva al responder o cambiar de etapa ocurre en el webhook y en leads PATCH.)
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServiceClient } from '@/lib/supabase';
import { FOLLOWUP_SEQUENCE } from '@/lib/followups';
import { sendFollowUpEmail } from '@/lib/email';
import { composeFollowUp, type FollowUpAgent } from '@/lib/followups-ai';
import { safeEqual } from '@/lib/secure-compare';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !safeEqual(req.headers.authorization ?? '', `Bearer ${secret}`)) {
    return res.status(401).json({ error: 'No autorizado' });
  }

  const db = getServiceClient();

  const { data: jobs, error } = await db
    .from('follow_up_jobs')
    .select('id, user_id, lead_id, step_index')
    .eq('status', 'pending')
    .lte('scheduled_at', new Date().toISOString())
    .order('scheduled_at', { ascending: true })
    .limit(100);

  if (error) {
    console.error('[cron:follow-ups]', error.message);
    return res.status(500).json({ error: 'Error al cargar follow-ups' });
  }

  const agentCache: Record<string, (FollowUpAgent & { email?: string | null }) | null> = {};
  let sent = 0, skipped = 0, failed = 0;

  for (const job of jobs ?? []) {
    const { data: lead } = await db
      .from('leads')
      .select('name, email, status, source, property_type, budget_min, budget_max, notes')
      .eq('id', job.lead_id)
      .single();

    const step = FOLLOWUP_SEQUENCE[job.step_index];

    if (!lead || !lead.email || lead.status === 'cerrado' || lead.status === 'perdido' || !step) {
      await db.from('follow_up_jobs').update({ status: 'skipped' }).eq('id', job.id);
      skipped++;
      continue;
    }

    if (!(job.user_id in agentCache)) {
      const { data: u } = await db.from('users').select('name, email, phone, company').eq('id', job.user_id).single();
      agentCache[job.user_id] = u ?? null;
    }

    const agent = agentCache[job.user_id] ?? {};
    const { subject, body } = await composeFollowUp(step, job.step_index, lead, agent);

    try {
      await sendFollowUpEmail(lead.email, { subject, body, agentName: agent.name, replyTo: agent.email });
      await db.from('follow_up_jobs').update({ status: 'sent', sent_at: new Date().toISOString() }).eq('id', job.id);
      sent++;
    } catch (e) {
      console.error('[cron:follow-ups] send error:', e instanceof Error ? e.message : e);
      await db.from('follow_up_jobs').update({ status: 'failed' }).eq('id', job.id);
      failed++;
    }
  }

  return res.status(200).json({ ok: true, processed: (jobs ?? []).length, sent, skipped, failed });
}
