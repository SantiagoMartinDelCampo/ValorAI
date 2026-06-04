/**
 * /api/matching
 *
 * GET — Cruza leads activos con valuaciones completadas y devuelve pares compatibles.
 * El score de compatibilidad se calcula programáticamente (sin IA para mantener latencia baja).
 *
 * Score de compatibilidad (0-100):
 *   +40 pts — tipo de propiedad coincide
 *   +40 pts — precio de valuación está dentro del presupuesto del lead
 *   +20 pts — confianza de la valuación (escalado)
 *   -10 pts — lead está en estado 'perdido' o 'cerrado'
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { getServiceClient } from '@/lib/supabase';

export interface MatchResult {
  lead_id: string;
  lead_name: string;
  lead_status: string;
  lead_phone: string | null;
  lead_email: string | null;
  lead_budget_min: number | null;
  lead_budget_max: number | null;
  lead_property_type: string | null;
  valuation_id: string;
  valuation_address: string;
  valuation_city: string;
  valuation_property_type: string;
  valuation_operation_type: string;
  valuation_price: number;
  valuation_confidence: number | null;
  compatibility_score: number;
  match_reasons: string[];
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  const db = getServiceClient();
  const userId = session.user.id;

  // Cargar leads activos (excluir perdidos) y valuaciones completas en paralelo
  const [leadsRes, valuationsRes] = await Promise.all([
    db
      .from('leads')
      .select('*')
      .eq('user_id', userId)
      .not('status', 'eq', 'perdido')
      .order('created_at', { ascending: false }),
    db
      .from('valuations')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'complete')
      .not('price_estimate', 'is', null)
      .order('created_at', { ascending: false }),
  ]);

  if (leadsRes.error) {
    console.error('[matching] leads error:', leadsRes.error.message);
    return res.status(500).json({ error: 'Error al cargar leads' });
  }

  if (valuationsRes.error) {
    console.error('[matching] valuations error:', valuationsRes.error.message);
    return res.status(500).json({ error: 'Error al cargar valuaciones' });
  }

  const leads = leadsRes.data ?? [];
  const valuations = valuationsRes.data ?? [];

  if (!leads.length || !valuations.length) {
    return res.status(200).json({
      ok: true,
      data: [],
      meta: {
        leads_count: leads.length,
        valuations_count: valuations.length,
        has_data: false,
      },
    });
  }

  const matches: MatchResult[] = [];

  for (const lead of leads) {
    for (const val of valuations) {
      const reasons: string[] = [];
      let score = 0;

      // Tipo de propiedad
      if (lead.property_type && lead.property_type === val.property_type) {
        score += 40;
        reasons.push(`Tipo coincide: ${val.property_type}`);
      } else if (!lead.property_type) {
        score += 10; // sin preferencia = compatible con cualquiera
        reasons.push('Sin preferencia de tipo');
      }

      // Presupuesto vs precio
      const price = Number(val.price_estimate);
      const budMin = lead.budget_min ? Number(lead.budget_min) : null;
      const budMax = lead.budget_max ? Number(lead.budget_max) : null;

      if (budMin !== null && budMax !== null) {
        if (price >= budMin && price <= budMax) {
          score += 40;
          reasons.push('Precio dentro del presupuesto');
        } else if (price >= budMin * 0.85 && price <= budMax * 1.15) {
          score += 20;
          reasons.push('Precio cercano al presupuesto (±15%)');
        }
      } else if (budMax !== null && price <= budMax) {
        score += 30;
        reasons.push('Precio dentro del máximo');
      } else if (budMin !== null && price >= budMin) {
        score += 20;
        reasons.push('Precio sobre el mínimo del lead');
      } else if (budMin === null && budMax === null) {
        score += 15; // sin presupuesto = potencialmente compatible
        reasons.push('Presupuesto abierto');
      }

      // Confianza de valuación
      const confidence = Number(val.confidence ?? 0);
      score += Math.round((confidence / 100) * 20);

      // Solo mostrar matches con score mínimo
      if (score >= 30) {
        matches.push({
          lead_id: lead.id,
          lead_name: String(lead.name),
          lead_status: String(lead.status),
          lead_phone: lead.phone ?? null,
          lead_email: lead.email ?? null,
          lead_budget_min: lead.budget_min ?? null,
          lead_budget_max: lead.budget_max ?? null,
          lead_property_type: lead.property_type ?? null,
          valuation_id: val.id,
          valuation_address: String(val.address),
          valuation_city: String(val.city),
          valuation_property_type: String(val.property_type),
          valuation_operation_type: String(val.operation_type),
          valuation_price: price,
          valuation_confidence: val.confidence ?? null,
          compatibility_score: Math.min(100, score),
          match_reasons: reasons,
        });
      }
    }
  }

  // Ordenar por score desc, limitar a 50 resultados
  matches.sort((a, b) => b.compatibility_score - a.compatibility_score);
  const topMatches = matches.slice(0, 50);

  return res.status(200).json({
    ok: true,
    data: topMatches,
    meta: {
      leads_count: leads.length,
      valuations_count: valuations.length,
      matches_count: topMatches.length,
      has_data: true,
    },
  });
}
