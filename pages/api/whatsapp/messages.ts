/**
 * /api/whatsapp/messages?leadId=...
 * GET — historial de mensajes de WhatsApp de un lead del usuario autenticado.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { getServiceClient } from '@/lib/supabase';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  const leadId = req.query.leadId as string;
  if (!leadId) {
    return res.status(400).json({ error: 'leadId requerido' });
  }

  const db = getServiceClient();

  // Verificar ownership del lead
  const { data: lead } = await db
    .from('leads')
    .select('id')
    .eq('id', leadId)
    .eq('user_id', session.user.id)
    .single();

  if (!lead) {
    return res.status(404).json({ error: 'Lead no encontrado' });
  }

  const { data, error } = await db
    .from('whatsapp_messages')
    .select('id, direction, body, status, created_at')
    .eq('lead_id', leadId)
    .order('created_at', { ascending: true })
    .limit(200);

  if (error) {
    console.error('[whatsapp:messages]', error.message);
    return res.status(500).json({ error: 'Error al cargar mensajes' });
  }

  return res.status(200).json({ ok: true, data: data ?? [] });
}
