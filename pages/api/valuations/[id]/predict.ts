/**
 * /api/valuations/[id]/predict
 *
 * POST — Valuación predictiva 6/12 meses con Gemini 3.5 Flash (thinking habilitado).
 * Proyecta el valor de la propiedad a 6 y 12 meses analizando tendencias del mercado.
 *
 * SEGURIDAD:
 * - Requiere sesión NextAuth válida
 * - Verifica ownership de la valuación
 * - Verifica límite de predictive_valuations del plan
 * - Requiere que la valuación esté en status 'complete'
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { getServiceClient } from '@/lib/supabase';
import { checkAndIncrementUsage } from '@/lib/usage';
import { getPredictiveModel, generateJson } from '@/lib/gemini';

const SYSTEM_PROMPT = `Eres un analista inmobiliario senior en México especializado en valuación predictiva.
Tu tarea es proyectar el valor de una propiedad a 6 y 12 meses, considerando:
- Tendencias macroeconómicas de México (inflación, tasas Banxico, tipo de cambio)
- Dinámica de oferta/demanda en la zona específica
- Ciclos inmobiliarios históricos por tipo de propiedad y ciudad
- Factores de riesgo y catalizadores locales

INSTRUCCIONES:
- Basa la proyección en el precio estimado actual como punto de partida
- Sé realista: la mayoría de mercados mexicanos crecen 3-8% anual en términos nominales
- Mercados turísticos (Cancún, Los Cabos, Puerto Vallarta): pueden superar 10-15% anual
- CDMX zonas premium: 5-8% anual. Zonas medias: 3-6%.
- GDL, MTY: 4-7% anual según zona
- Responde ÚNICAMENTE con JSON válido siguiendo el esquema exacto
- No uses markdown, no uses backticks, solo JSON puro

HORIZONTES DE PROYECCIÓN:
- Corto plazo (6-12 meses): alta confiabilidad, basado en tendencias actuales
- Mediano plazo (2-3 años): confiabilidad media, considera ciclos inmobiliarios
- Largo plazo (5 años): baja confiabilidad, escenario referencial con rango amplio

ESQUEMA DE RESPUESTA:
{
  "months_6": {
    "low": <integer MXN — valor conservador a 6 meses>,
    "mid": <integer MXN — valor más probable a 6 meses>,
    "high": <integer MXN — valor optimista a 6 meses>,
    "change_pct": <decimal — variación % respecto al precio actual, puede ser negativo>,
    "trend": <"alza" | "estable" | "baja">
  },
  "months_12": {
    "low": <integer MXN>,
    "mid": <integer MXN>,
    "high": <integer MXN>,
    "change_pct": <decimal>,
    "trend": <"alza" | "estable" | "baja">
  },
  "years_2": {
    "low": <integer MXN — acumulado a 2 años>,
    "mid": <integer MXN>,
    "high": <integer MXN>,
    "change_pct": <decimal — variación % total acumulada desde el precio actual>,
    "trend": <"alza" | "estable" | "baja">
  },
  "years_3": {
    "low": <integer MXN — acumulado a 3 años>,
    "mid": <integer MXN>,
    "high": <integer MXN>,
    "change_pct": <decimal — variación % total acumulada>,
    "trend": <"alza" | "estable" | "baja">
  },
  "years_5": {
    "low": <integer MXN — acumulado a 5 años, rango amplio por incertidumbre>,
    "mid": <integer MXN>,
    "high": <integer MXN>,
    "change_pct": <decimal — variación % total acumulada>,
    "trend": <"alza" | "estable" | "baja">
  },
  "confidence": <integer 0-100 — confianza GENERAL de la proyección corto plazo>,
  "risk_factors": [<string — hasta 3 riesgos principales>],
  "catalysts": [<string — hasta 3 factores positivos>],
  "recommendation": <string — 2-3 oraciones con recomendación estratégica para el agente>,
  "rationale": <string — 3-4 oraciones explicando la metodología y supuestos>
}`;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  const locale = req.cookies['NEXT_LOCALE'] === 'en' ? 'en' : 'es';
  const langNote = locale === 'en'
    ? '\n\nIMPORTANT: Write every text field of your response in ENGLISH (numbers and JSON keys unchanged).'
    : '';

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

  const { data: valuation, error: fetchError } = await db
    .from('valuations')
    .select('*')
    .eq('id', id)
    .eq('user_id', session.user.id)
    .single();

  if (fetchError || !valuation) {
    return res.status(404).json({ error: tt('Valuación no encontrada') });
  }

  if (valuation.status !== 'complete' || !valuation.price_estimate) {
    return res.status(400).json({
      error: tt('La valuación debe estar completada antes de generar una proyección predictiva.'),
    });
  }

  // ── Verificar límite de uso (incrementa atómicamente) ─────────────────────
  let usageResult;
  try {
    usageResult = await checkAndIncrementUsage(session.user.id, 'predictive_valuations');
  } catch (err) {
    console.error('[predict] Usage check error:', err);
    return res.status(500).json({ error: tt('Error al verificar límite de uso') });
  }

  if (!usageResult.allowed) {
    const msgs: Record<string, string> = {
      trial:   tt('Las valuaciones predictivas no están disponibles en el trial.'),
      starter: tt('Alcanzaste tu límite de {n} valuaciones predictivas este mes.', { n: usageResult.limit }),
      pro:     tt('Alcanzaste tu límite este mes.'),
      agencia: tt('Alcanzaste tu límite este mes.'),
    };
    return res.status(429).json({
      error: msgs[usageResult.plan] ?? 'Límite de uso alcanzado',
      plan: usageResult.plan,
      limit: usageResult.limit,
      resetAt: usageResult.resetAt,
      upgrade: usageResult.plan === 'trial' || usageResult.plan === 'starter',
    });
  }

  const propertyDesc = buildPropertyDesc(valuation);

  try {
    // generateJson reintenta (errores transitorios + JSON inválido),
    // repara JSON truncado y cae a modelo de fallback si hace falta.
    const prediction = await generateJson(
      getPredictiveModel,
      `${SYSTEM_PROMPT}\n\nANALIZA ESTA PROPIEDAD Y GENERA LA PROYECCIÓN:\n\n${propertyDesc}${langNote}`,
      { label: 'predict' }
    );

    if (!prediction.months_6 || !prediction.months_12) {
      console.error('[predict] Incomplete response keys:', Object.keys(prediction));
      return res.status(502).json({ error: tt('Respuesta de IA incompleta. Intenta de nuevo.') });
    }

    const predictiveData = {
      ...prediction,
      generated_at: new Date().toISOString(),
      base_price: valuation.price_estimate,
    };

    const { data: updated, error: updateError } = await db
      .from('valuations')
      .update({ predictive_data: predictiveData })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      console.error('[predict] DB update error:', updateError.message);
      return res.status(500).json({ error: tt('Error al guardar proyección') });
    }

    return res.status(200).json({
      ok: true,
      data: predictiveData,
      valuation: updated,
      usage: {
        remaining: usageResult.remaining,
        limit: usageResult.limit,
        resetAt: usageResult.resetAt,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error desconocido';
    console.error('[predict] Gemini error:', msg);
    return res.status(502).json({ error: tt('Error al conectar con el servicio de IA. Intenta de nuevo.') });
  }
}

function buildPropertyDesc(v: Record<string, unknown>): string {
  const isRenta = v.operation_type === 'renta';
  const parts: string[] = [
    `Tipo: ${v.property_type}`,
    `Operación: ${isRenta ? 'Renta' : 'Venta'}`,
    `Ubicación: ${v.address}, ${v.city}, ${v.state}`,
    `Precio estimado actual: $${Number(v.price_estimate).toLocaleString('es-MX')} MXN${isRenta ? '/mes' : ''}`,
    `Tendencia de mercado actual: ${v.market_trend}`,
    `Confianza de valuación: ${v.confidence}%`,
    `Superficie total: ${v.sqm_total} m²`,
  ];
  if (v.sqm_built)        parts.push(`Superficie construida: ${v.sqm_built} m²`);
  if (v.bedrooms != null) parts.push(`Recámaras: ${v.bedrooms}`);
  if (v.bathrooms != null) parts.push(`Baños: ${v.bathrooms}`);
  if (v.parking)          parts.push(`Estacionamientos: ${v.parking}`);
  if (v.age_years != null) parts.push(`Antigüedad: ${v.age_years} años`);
  parts.push(`Condición: ${v.condition}`);
  const amenities = v.amenities as string[];
  if (amenities?.length)  parts.push(`Amenidades: ${amenities.join(', ')}`);
  if (v.notes)            parts.push(`Notas: ${v.notes}`);
  return parts.join('\n');
}
