/**
 * /api/opportunities
 *
 * GET — Motor de oportunidades con datos propios del agente.
 *
 * Detecta de forma determinista (sin IA → instantáneo, sin costo, sin fallos):
 *  1. lead_nuevo        — leads nuevos sin contactar en 48h+
 *  2. lead_desatendido  — leads activos sin movimiento en 5+ días
 *  3. oferta_en_curso   — leads en etapa de oferta (sugerir asistente de negociación)
 *  4. precio_bajo       — valuación con precio/m² 15%+ debajo de sus comparables (inversión)
 *  5. sobreprecio       — valuación con precio/m² 15%+ arriba de sus comparables (riesgo)
 *  6. match_caliente    — lead activo cuyo presupuesto y tipo coinciden con una valuación
 *  7. zona_en_alza      — análisis de mercado reciente con tendencia alza donde el agente tiene propiedades
 *  8. valuacion_incompleta — valuación completada sin fotos o sin descripción IA (listing a medias)
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getApiSession } from '@/lib/api-auth';
import { getServiceClient } from '@/lib/supabase';

export interface Opportunity {
  id: string;
  type: string;
  severity: 'alta' | 'media';
  title: string;
  description: string;
  action_label: string;
  action_href: string;
  created_basis: string; // fecha del dato que originó la alerta
}

const DAY = 24 * 60 * 60 * 1000;
const daysSince = (iso: string | null | undefined): number =>
  iso ? Math.floor((Date.now() - new Date(iso).getTime()) / DAY) : 0;

const fmtMXN = (n: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n);

const median = (nums: number[]): number => {
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  const db = getServiceClient();
  const userId = session.user.id;

  const [leadsRes, valsRes, compsRes, marketRes] = await Promise.all([
    db.from('leads')
      .select('id, name, status, score, budget_min, budget_max, property_type, created_at, updated_at')
      .eq('user_id', userId)
      .not('status', 'in', '("perdido","cerrado")'),
    db.from('valuations')
      .select('id, title, address, city, property_type, operation_type, price_estimate, price_per_sqm, sqm_total, sqm_built, photos, ai_description, status, created_at')
      .eq('user_id', userId)
      .eq('status', 'complete')
      .not('price_estimate', 'is', null),
    db.from('comparables')
      .select('valuation_id, price, sqm')
      .eq('user_id', userId),
    db.from('market_analyses')
      .select('city, zone, property_type, operation, data, created_at')
      .eq('user_id', userId)
      .gte('created_at', new Date(Date.now() - 90 * DAY).toISOString())
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  const firstError = leadsRes.error ?? valsRes.error ?? compsRes.error ?? marketRes.error;
  if (firstError) {
    console.error('[opportunities] db error:', firstError.message);
    return res.status(500).json({ error: 'Error al cargar datos' });
  }

  const leads = leadsRes.data ?? [];
  const valuations = valsRes.data ?? [];
  const comparables = compsRes.data ?? [];
  const analyses = marketRes.data ?? [];

  const opps: Opportunity[] = [];

  // ── 1-3: Leads ─────────────────────────────────────────────────────────────
  for (const lead of leads) {
    const idle = daysSince(lead.updated_at ?? lead.created_at);

    if (lead.status === 'nuevo' && daysSince(lead.created_at) >= 2) {
      opps.push({
        id: `lead_nuevo:${lead.id}`,
        type: 'lead_nuevo',
        severity: 'alta',
        title: `${lead.name} lleva ${daysSince(lead.created_at)} días sin primer contacto`,
        description: 'Los leads contactados en las primeras 48 horas cierran significativamente más. Llámalo o mándale un WhatsApp hoy.',
        action_label: 'Abrir en CRM',
        action_href: '/crm',
        created_basis: lead.created_at,
      });
    } else if (lead.status === 'oferta') {
      opps.push({
        id: `oferta:${lead.id}`,
        type: 'oferta_en_curso',
        severity: 'alta',
        title: `${lead.name} está en etapa de oferta`,
        description: 'Es el momento crítico del cierre. Usa el asistente de negociación en la valuación correspondiente para preparar tu estrategia.',
        action_label: 'Abrir en CRM',
        action_href: '/crm',
        created_basis: lead.updated_at ?? lead.created_at,
      });
    } else if (['contactado', 'visita'].includes(lead.status) && idle >= 5) {
      opps.push({
        id: `lead_idle:${lead.id}`,
        type: 'lead_desatendido',
        severity: (lead.score ?? 0) >= 60 ? 'alta' : 'media',
        title: `${lead.name} (${lead.status}) sin movimiento desde hace ${idle} días`,
        description: (lead.score ?? 0) >= 60
          ? `Lead con score ${lead.score} — de tus mejores prospectos. Un seguimiento hoy puede reactivarlo antes de que compre con otro agente.`
          : 'Un mensaje corto de seguimiento mantiene viva la relación y te mantiene presente.',
        action_label: 'Abrir en CRM',
        action_href: '/crm',
        created_basis: lead.updated_at ?? lead.created_at,
      });
    }
  }

  // ── 4-5: Precio vs comparables ─────────────────────────────────────────────
  const compsByValuation = new Map<string, { price: number; sqm: number }[]>();
  for (const c of comparables) {
    if (!c.sqm || !c.price) continue;
    const list = compsByValuation.get(c.valuation_id) ?? [];
    list.push({ price: Number(c.price), sqm: Number(c.sqm) });
    compsByValuation.set(c.valuation_id, list);
  }

  for (const val of valuations) {
    const comps = compsByValuation.get(val.id) ?? [];
    if (comps.length < 2 || !val.price_per_sqm) continue; // mínimo 2 comps para señal confiable

    const marketSqm = median(comps.map(c => c.price / c.sqm));
    const ratio = Number(val.price_per_sqm) / marketSqm;
    const label = val.title?.trim() || `${val.property_type} en ${val.city}`;

    if (ratio <= 0.85) {
      opps.push({
        id: `precio_bajo:${val.id}`,
        type: 'precio_bajo',
        severity: 'alta',
        title: `${label} está ${Math.round((1 - ratio) * 100)}% debajo del mercado`,
        description: `Su precio/m² (${fmtMXN(Number(val.price_per_sqm))}) está muy por debajo de la mediana de sus ${comps.length} comparables (${fmtMXN(Math.round(marketSqm))}). Oportunidad de inversión o margen para subir el precio de lista.`,
        action_label: 'Ver valuación',
        action_href: `/valuations/${val.id}`,
        created_basis: val.created_at,
      });
    } else if (ratio >= 1.15) {
      opps.push({
        id: `sobreprecio:${val.id}`,
        type: 'sobreprecio',
        severity: 'media',
        title: `${label} está ${Math.round((ratio - 1) * 100)}% arriba del mercado`,
        description: `Su precio/m² supera la mediana de sus comparables (${fmtMXN(Math.round(marketSqm))}). Riesgo de que se estanque en portales — considera ajustar o justificar el premium con el propietario.`,
        action_label: 'Ver valuación',
        action_href: `/valuations/${val.id}`,
        created_basis: val.created_at,
      });
    }
  }

  // ── 6: Matches calientes lead ↔ valuación ──────────────────────────────────
  for (const lead of leads) {
    if (!['nuevo', 'contactado', 'visita'].includes(lead.status)) continue;
    for (const val of valuations) {
      if (val.operation_type === 'renta') continue;
      const typeOk = !lead.property_type || lead.property_type === val.property_type;
      if (!typeOk) continue;
      const price = Number(val.price_estimate);
      const budMin = lead.budget_min ? Number(lead.budget_min) : null;
      const budMax = lead.budget_max ? Number(lead.budget_max) : null;
      const inBudget = budMin !== null && budMax !== null && price >= budMin && price <= budMax;
      if (!inBudget) continue;

      const label = val.title?.trim() || `${val.property_type} en ${val.city}`;
      opps.push({
        id: `match:${lead.id}:${val.id}`,
        type: 'match_caliente',
        severity: 'alta',
        title: `${lead.name} encaja con ${label}`,
        description: `Precio (${fmtMXN(price)}) dentro de su presupuesto y tipo de propiedad compatible. Propónsela antes de que encuentre algo similar en portales.`,
        action_label: 'Ver matching',
        action_href: '/matching',
        created_basis: val.created_at,
      });
      break; // máximo 1 alerta de match por lead para no saturar
    }
  }

  // ── 7: Zonas en alza ───────────────────────────────────────────────────────
  const alertedCities = new Set<string>();
  for (const a of analyses) {
    const trend = (a.data as Record<string, unknown> | null)?.trend;
    if (trend !== 'alza') continue;
    const cityKey = a.city.toLowerCase();
    if (alertedCities.has(cityKey)) continue;

    const valsInCity = valuations.filter(v => v.city?.toLowerCase() === cityKey);
    if (!valsInCity.length) continue;
    alertedCities.add(cityKey);

    const pct = (a.data as Record<string, unknown>)?.trend_annual_pct;
    opps.push({
      id: `alza:${cityKey}`,
      type: 'zona_en_alza',
      severity: 'media',
      title: `${a.city} en tendencia de alza${typeof pct === 'number' ? ` (~${pct}% anual)` : ''}`,
      description: `Tu análisis de mercado reciente detectó tendencia al alza y tienes ${valsInCity.length} propiedad${valsInCity.length > 1 ? 'es' : ''} valuada${valsInCity.length > 1 ? 's' : ''} ahí. Buen momento para contactar propietarios indecisos o re-valuar.`,
      action_label: 'Ver análisis',
      action_href: '/market',
      created_basis: a.created_at,
    });
  }

  // ── 8: Valuaciones con listing a medias ────────────────────────────────────
  for (const val of valuations) {
    const photos = Array.isArray(val.photos) ? val.photos : [];
    const missing: string[] = [];
    if (!photos.length) missing.push('fotos');
    if (!val.ai_description) missing.push('descripción IA');
    if (!missing.length || daysSince(val.created_at) < 3) continue;

    const label = val.title?.trim() || `${val.property_type} en ${val.city}`;
    opps.push({
      id: `incompleta:${val.id}`,
      type: 'valuacion_incompleta',
      severity: 'media',
      title: `${label} no tiene ${missing.join(' ni ')}`,
      description: 'Una valuación sin material de listing no se puede promocionar. Completa el anuncio para moverla a portales y redes.',
      action_label: 'Completar',
      action_href: `/valuations/${val.id}`,
      created_basis: val.created_at,
    });
  }

  // Ordenar: alta primero, luego por fecha del dato más reciente
  opps.sort((a, b) =>
    a.severity !== b.severity
      ? (a.severity === 'alta' ? -1 : 1)
      : new Date(b.created_basis).getTime() - new Date(a.created_basis).getTime()
  );

  return res.status(200).json({
    ok: true,
    data: opps.slice(0, 30),
    meta: {
      total: opps.length,
      leads_count: leads.length,
      valuations_count: valuations.length,
      generated_at: new Date().toISOString(),
    },
  });
}
