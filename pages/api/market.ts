/**
 * /api/market
 *
 * GET  — Lista los análisis guardados del usuario (hasta 20 más recientes).
 * POST — Genera y guarda un análisis de mercado con Gemini 2.5 Flash.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import { getServiceClient } from '@/lib/supabase';
import { getValuationModel } from '@/lib/gemini';
import { checkAndIncrementUsage } from '@/lib/usage';

const Schema = z.object({
  city:          z.string().min(2).max(100),
  zone:          z.string().max(100).optional().nullable(),
  property_type: z.enum(['casa', 'depto', 'local', 'terreno', 'oficina']),
  operation:     z.enum(['venta', 'renta']),
});

const SYSTEM_PROMPT = `Eres un analista inmobiliario senior especializado en el mercado mexicano.
Tienes conocimiento profundo de precios, tendencias y dinámicas de mercado en todas las ciudades de México.

INSTRUCCIONES:
- Analiza el mercado inmobiliario de la zona solicitada con toda la precisión posible
- Usa datos de mercado reales que conoces de México (precios por zona, tendencias, ciclos)
- Si se proporcionan valuaciones del usuario como calibración, úsalas para ajustar tus estimaciones
- Sé específico y realista. Usa rangos de precios coherentes con el mercado mexicano actual
- Para rentas: expresa precios en MXN/mes. Para ventas: en MXN total
- Responde ÚNICAMENTE con JSON válido sin markdown ni backticks

ESQUEMA DE RESPUESTA:
{
  "avg_price_per_sqm": <integer MXN — precio promedio por m² en la zona>,
  "avg_total_price": <integer MXN — precio total promedio para el tipo de propiedad típico>,
  "price_range": {
    "low": <integer MXN — límite inferior del rango de mercado>,
    "high": <integer MXN — límite superior del rango de mercado>
  },
  "trend": <"alza" | "estable" | "baja">,
  "trend_annual_pct": <decimal — variación % anual estimada del precio>,
  "demand_level": <"alta" | "media" | "baja">,
  "supply_level": <"alta" | "media" | "baja">,
  "days_on_market_avg": <integer — días promedio que tarda en venderse/rentarse>,
  "absorption_rate": <decimal — % de inventario que se vende/renta por mes>,
  "comparable_zones": [
    {
      "name": <string — nombre de zona/colonia comparable>,
      "price_per_sqm": <integer MXN>,
      "vs_pct": <decimal — diferencia % vs zona analizada, negativo si es más barata>,
      "trend": <"alza" | "estable" | "baja">
    }
  ],
  "key_insights": [<string — 4 hallazgos clave del mercado>],
  "opportunity": <string — 1 oportunidad concreta para el agente en este mercado>,
  "risk": <string — 1 riesgo principal a considerar>,
  "best_time_to_act": <string — recomendación de timing para comprar/vender/rentar>,
  "recommendation": <string — 2-3 oraciones con recomendación estratégica para el agente>,
  "confidence": <integer 0-100>,
  "rationale": <string — metodología y fuentes de datos usadas para el análisis>,
  "data_note": <string — nota sobre la actualidad de los datos>
}`;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  const db = getServiceClient();

  // ── GET: listar análisis guardados ────────────────────────────────────────
  if (req.method === 'GET') {
    const { data, error } = await db
      .from('market_analyses')
      .select('id, city, zone, property_type, operation, created_at, data')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(20);

    if (error) {
      console.error('[market:GET]', error.message);
      return res.status(500).json({ error: 'Error al cargar análisis' });
    }

    return res.status(200).json({ ok: true, data: data ?? [] });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  // ── POST: generar y guardar nuevo análisis ────────────────────────────────
  const plan = (session.user as any).plan ?? 'trial';
  if (plan === 'trial') {
    return res.status(403).json({
      error: 'El análisis de mercado no está disponible en el Trial.',
      upgrade: true,
    });
  }

  const parsed = Schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message ?? 'Datos inválidos' });
  }

  // Verificar límite de uso
  const usageCheck = await checkAndIncrementUsage(session.user.id, 'market_analysis');
  if (!usageCheck.allowed) {
    return res.status(429).json({
      error: `Límite de análisis de mercado alcanzado (${usageCheck.limit}/mes). Reinicia el ${usageCheck.resetAt ? new Date(usageCheck.resetAt).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' }) : 'próximo mes'}.`,
      plan: usageCheck.plan,
      limit: usageCheck.limit,
      resetAt: usageCheck.resetAt,
    });
  }

  const { city, zone, property_type, operation } = parsed.data;

  // Cargar valuaciones propias del usuario en esa ciudad para calibrar el análisis
  const { data: userValuations } = await db
    .from('valuations')
    .select('address, city, property_type, operation_type, price_estimate, price_per_sqm, confidence, sqm_total, condition, market_trend, created_at')
    .eq('user_id', session.user.id)
    .eq('status', 'complete')
    .ilike('city', `%${city}%`)
    .eq('operation_type', operation)
    .not('price_estimate', 'is', null)
    .order('created_at', { ascending: false })
    .limit(10);

  const isRenta = operation === 'renta';
  const zoneLabel = zone ? `colonia/zona ${zone}, ` : '';
  const calibrationSection = userValuations?.length
    ? `\nDatos de calibración — valuaciones reales del agente en ${city}:\n${
        userValuations.map(v =>
          `- ${v.address}: $${Number(v.price_estimate).toLocaleString('es-MX')} MXN${isRenta ? '/mes' : ''} | ${v.sqm_total}m² | $${Number(v.price_per_sqm).toLocaleString('es-MX')}/m² | condición: ${v.condition}`
        ).join('\n')
      }\nUsa estos datos como referencia de mercado real en esa ciudad.`
    : '';

  const prompt = `${SYSTEM_PROMPT}

SOLICITUD DE ANÁLISIS:
Ciudad: ${city}
${zone ? `Zona/Colonia: ${zone}` : 'Zona: ciudad en general'}
Tipo de propiedad: ${property_type}
Tipo de operación: ${operation}
${calibrationSection}

Genera el análisis completo de mercado para ${zoneLabel}${city}, ${property_type} en ${operation}:`;

  try {
    const model = getValuationModel();
    const result = await model.generateContent(prompt);
    const raw = result.response.text();

    let analysis: Record<string, unknown>;
    try {
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No JSON en respuesta');
      analysis = JSON.parse(jsonMatch[0]);
    } catch {
      console.error('[market] JSON parse error:', raw.slice(0, 300));
      return res.status(502).json({ error: 'Error al procesar respuesta de IA. Intenta de nuevo.' });
    }

    const generatedAt = new Date().toISOString();

    // Guardar en base de datos
    const { data: saved, error: saveErr } = await db
      .from('market_analyses')
      .insert({
        user_id: session.user.id,
        city,
        zone: zone ?? null,
        property_type,
        operation,
        data: {
          ...analysis,
          generated_at: generatedAt,
          calibrated_with: userValuations?.length ?? 0,
        },
      })
      .select('id')
      .single();

    if (saveErr) {
      console.error('[market] save error:', saveErr.message);
    }

    return res.status(200).json({
      ok: true,
      data: {
        id: saved?.id ?? null,
        ...analysis,
        city,
        zone: zone ?? null,
        property_type,
        operation,
        generated_at: generatedAt,
        calibrated_with: userValuations?.length ?? 0,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error desconocido';
    console.error('[market] Gemini error:', msg);
    return res.status(502).json({ error: 'Error al conectar con el servicio de IA. Intenta de nuevo.' });
  }
}
