/**
 * /api/whatsapp/send
 * POST { leadId, body } — envía un mensaje de WhatsApp al teléfono del lead
 * y lo guarda en el historial.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { z } from 'zod';
import { getServiceClient } from '@/lib/supabase';
import { checkAndIncrementUsage } from '@/lib/usage';
import { sendWhatsAppText, isWhatsAppConfigured, normalizePhone } from '@/lib/whatsapp';

const Schema = z.object({
  leadId: z.string().uuid('Lead inválido'),
  body:   z.string().min(1, 'Mensaje vacío').max(4000),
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

  if (!isWhatsAppConfigured()) {
    return res.status(503).json({ error: tt('WhatsApp no está configurado en el servidor.') });
  }

  const parsed = Schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message ?? 'Datos inválidos' });
  }

  const { leadId, body } = parsed.data;
  const db = getServiceClient();

  // Verificar ownership del lead y obtener teléfono
  const { data: lead, error } = await db
    .from('leads')
    .select('id, phone')
    .eq('id', leadId)
    .eq('user_id', session.user.id)
    .single();

  if (error || !lead) {
    return res.status(404).json({ error: tt('Lead no encontrado') });
  }
  if (!lead.phone) {
    return res.status(400).json({ error: tt('El lead no tiene teléfono registrado.') });
  }

  // Gate por plan (incrementa atómicamente). Tope anti-abuso por mensajes salientes.
  let usage;
  try {
    usage = await checkAndIncrementUsage(session.user.id, 'whatsapp_send');
  } catch (err) {
    console.error('[whatsapp:send] usage error:', err);
    return res.status(500).json({ error: tt('Error al verificar límite de uso') });
  }
  if (!usage.allowed) {
    return res.status(usage.limit === 0 ? 403 : 429).json({
      error: usage.limit === 0
        ? 'La mensajería por WhatsApp está disponible a partir del plan Starter.'
        : tt('Alcanzaste tu límite de {n} mensajes de WhatsApp este mes.', { n: usage.limit }),
      plan: usage.plan,
      limit: usage.limit,
      resetAt: usage.resetAt,
      upgrade: true,
    });
  }

  const result = await sendWhatsAppText(lead.phone, body);
  if (!result.ok) {
    console.error('[whatsapp:send]', result.error);
    return res.status(502).json({ error: result.error ?? 'No se pudo enviar el mensaje' });
  }

  const { data: saved } = await db
    .from('whatsapp_messages')
    .insert({
      user_id:       session.user.id,
      lead_id:       leadId,
      contact_phone: normalizePhone(lead.phone),
      direction:     'out',
      body,
      wa_message_id: result.messageId ?? null,
      status:        'sent',
    })
    .select('id, direction, body, status, created_at')
    .single();

  return res.status(200).json({ ok: true, message: saved });
}
