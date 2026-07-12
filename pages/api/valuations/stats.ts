/**
 * /api/valuations/stats
 * GET → estadísticas semanales de valuaciones de los últimos 8 semanas
 *       + conteo de descripciones generadas
 *
 * Response:
 * {
 *   ok: true,
 *   data: {
 *     weekly: Array<{ week: string; venta: number; renta: number }>,
 *     descriptions_total: number,
 *     total: number,
 *   }
 * }
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { getServiceClient } from '@/lib/supabase';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: tt('Método no permitido') });
  }

  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ ok: false, error: tt('No autenticado') });
  }

  const db = getServiceClient();
  const userId = session.user.id;

  // Rango: últimas 8 semanas
  const now = new Date();
  const eightWeeksAgo = new Date(now);
  eightWeeksAgo.setDate(now.getDate() - 56); // 8 * 7

  const { data: valuations, error } = await db
    .from('valuations')
    .select('id, created_at, operation_type, ai_description, status')
    .eq('user_id', userId)
    .gte('created_at', eightWeeksAgo.toISOString())
    .order('created_at', { ascending: true });

  if (error) {
    console.error('[stats:GET]', error.message);
    return res.status(500).json({ ok: false, error: tt('Error al obtener estadísticas') });
  }

  // ── Agrupar por semana ────────────────────────────────────────────────────
  // Usamos etiqueta "DD MMM" del lunes de cada semana

  function getMondayLabel(dateStr: string): string {
    const d = new Date(dateStr);
    const day = d.getUTCDay(); // 0=Sun
    const diff = day === 0 ? -6 : 1 - day;
    d.setUTCDate(d.getUTCDate() + diff);
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
                    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    return `${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
  }

  // Generar las 8 semanas (incluyendo semanas sin datos)
  const weeks: string[] = [];
  for (let i = 7; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - i * 7);
    weeks.push(getMondayLabel(d.toISOString()));
  }

  // Mapa semana → { venta, renta }
  const weekMap: Record<string, { venta: number; renta: number }> = {};
  for (const w of weeks) {
    weekMap[w] = { venta: 0, renta: 0 };
  }

  let descriptionsTotal = 0;

  for (const v of valuations ?? []) {
    const label = getMondayLabel(v.created_at);
    if (weekMap[label]) {
      if (v.operation_type === 'renta') {
        weekMap[label].renta += 1;
      } else {
        weekMap[label].venta += 1;
      }
    }
    if (v.ai_description) {
      descriptionsTotal += 1;
    }
  }

  // ── Total histórico de descripciones (no solo 8 semanas) ─────────────────
  const { count: descCount } = await db
    .from('valuations')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .not('ai_description', 'is', null);

  const weekly = weeks.map(w => ({ week: w, ...weekMap[w] }));

  return res.status(200).json({
    ok: true,
    data: {
      weekly,
      descriptions_total: descCount ?? descriptionsTotal,
      total: valuations?.length ?? 0,
    },
  });
}
