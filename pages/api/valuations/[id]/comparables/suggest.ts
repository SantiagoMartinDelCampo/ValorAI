/**
 * /api/valuations/[id]/comparables/suggest
 *
 * POST → busca comparables reales en portales con IA (Gemini + Google Search).
 * No guarda nada: devuelve sugerencias para que el agente elija cuáles agregar.
 *
 * SEGURIDAD: sesión · ownership · cuota del plan (market_analysis) antes de llamar a la IA;
 * si la búsqueda falla, la cuota se devuelve.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getApiSession } from '@/lib/api-auth';
import { getReqT } from '@/lib/api-locale';
import { searchComparables } from '@/lib/comparables-search';
import { getServiceClient } from '@/lib/supabase';
import { checkAndIncrementUsage, refundUsage } from '@/lib/usage';
import type { Valuation } from '@/lib/types';

// La búsqueda con varias consultas puede tardar más de un minuto.
export const config = { maxDuration: 120 };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: tt('Método no permitido') });
  }

  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: tt('No autenticado') });
  }

  const { id } = req.query as { id: string };
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: tt('ID inválido') });
  }

  const db = getServiceClient();
  const { data: valuation } = await db
    .from('valuations')
    .select('*')
    .eq('id', id)
    .eq('user_id', session.user.id)
    .single();

  if (!valuation) {
    return res.status(404).json({ error: tt('Valuación no encontrada') });
  }

  const usage = await checkAndIncrementUsage(session.user.id, 'market_analysis');
  if (!usage.allowed) {
    return res.status(429).json({
      error: tt('Alcanzaste el límite de búsquedas con IA de tu plan'),
      limit: usage.limit,
      plan: usage.plan,
      resetAt: usage.resetAt,
    });
  }

  try {
    const suggestions = await searchComparables(valuation as Valuation);
    return res.status(200).json({ ok: true, data: suggestions });
  } catch (err) {
    console.error('[comparables:suggest]', err instanceof Error ? err.message : err);
    await refundUsage(session.user.id, 'market_analysis');
    return res.status(502).json({ error: tt('No se pudo buscar comparables ahora. Intenta de nuevo en unos minutos.') });
  }
}
