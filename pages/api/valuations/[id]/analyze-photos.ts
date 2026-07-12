/**
 * /api/valuations/[id]/analyze-photos
 *
 * POST — Valuación por foto: Gemini Vision analiza la condición real
 * de la propiedad desde las fotos y sugiere un ajuste al precio estimado.
 *
 * SEGURIDAD:
 * - Requiere sesión NextAuth válida
 * - Verifica ownership de la valuación
 * - Requiere al menos 1 foto y valuación completada
 * - Verifica límite de photo_analysis del plan
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { getServiceClient } from '@/lib/supabase';
import { checkAndIncrementUsage } from '@/lib/usage';
import { getVisionModel, urlToImagePart, generateJson } from '@/lib/gemini';

const SYSTEM_PROMPT = `Eres un tasador inmobiliario experto en México que analiza fotos de propiedades.
Tu tarea es evaluar la condición REAL de la propiedad desde las fotos y comparar con la condición reportada por el agente.

INSTRUCCIONES:
- Analiza cada foto cuidadosamente: acabados, estado de las instalaciones, mantenimiento, antigüedad visible
- Sé objetivo y honesto. Si la propiedad luce mejor que lo reportado, dilo. Si luce peor, también.
- El ajuste de precio debe ser coherente con la desviación de condición
- Si la condición coincide con lo reportado: ajuste_pct = 0
- Si está mejor de lo reportado: ajuste_pct positivo (ej: +5 a +15%)
- Si está peor: ajuste_pct negativo (ej: -5 a -20%)
- Responde ÚNICAMENTE con JSON válido, sin markdown ni backticks

ESQUEMA DE RESPUESTA:
{
  "condition_assessed": <"nuevo" | "excelente" | "bueno" | "regular" | "malo">,
  "condition_matches_reported": <true | false>,
  "adjustment_pct": <decimal — porcentaje de ajuste al precio, puede ser 0, positivo o negativo>,
  "price_adjusted": <integer MXN — precio ajustado (precio_actual * (1 + adjustment_pct/100))>,
  "confidence": <integer 0-100>,
  "observations": [<string — hasta 4 observaciones positivas visibles>],
  "concerns": [<string — hasta 3 preocupaciones o elementos negativos>],
  "rationale": <string — 2-3 oraciones explicando el análisis y el ajuste propuesto>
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
      error: tt('Genera primero la valuación base antes de analizar las fotos.'),
    });
  }

  const photos: string[] = Array.isArray(valuation.photos) ? valuation.photos : [];
  if (!photos.length) {
    return res.status(400).json({
      error: tt('Esta valuación no tiene fotos. Sube al menos una foto para el análisis.'),
    });
  }

  // ── Verificar límite de uso (incrementa atómicamente) ─────────────────────
  let usageResult;
  try {
    usageResult = await checkAndIncrementUsage(session.user.id, 'photo_analysis');
  } catch (err) {
    console.error('[analyze-photos] Usage check error:', err);
    return res.status(500).json({ error: tt('Error al verificar límite de uso') });
  }
  if (!usageResult.allowed) {
    return res.status(429).json({
      error: tt('Alcanzaste tu límite de {n} análisis de fotos este mes.', { n: usageResult.limit }),
      plan: usageResult.plan,
      limit: usageResult.limit,
      resetAt: usageResult.resetAt,
    });
  }

  const photosToUse = photos.slice(0, 6);

  const context = [
    `Tipo de propiedad: ${valuation.property_type}`,
    `Condición reportada por el agente: ${valuation.condition}`,
    `Precio estimado actual: $${Number(valuation.price_estimate).toLocaleString('es-MX')} MXN`,
    `Superficie total: ${valuation.sqm_total} m²`,
    valuation.sqm_built ? `Superficie construida: ${valuation.sqm_built} m²` : '',
    valuation.age_years != null ? `Antigüedad reportada: ${valuation.age_years} años` : '',
    `Amenidades reportadas: ${(valuation.amenities as string[])?.join(', ') || 'ninguna'}`,
  ].filter(Boolean).join('\n');

  try {
    const imageParts = await Promise.all(photosToUse.map(url => urlToImagePart(url)));

    const analysis = await generateJson(
      getVisionModel,
      [
        SYSTEM_PROMPT,
        ...imageParts,
        `DATOS REPORTADOS DE LA PROPIEDAD:\n${context}\n\nAnaliza las fotos y genera el reporte de valuación visual:${langNote}`,
      ],
      { label: 'analyze-photos' }
    );

    const photoAnalysis = {
      ...analysis,
      analyzed_at: new Date().toISOString(),
      photos_analyzed: photosToUse.length,
      base_price: valuation.price_estimate,
    };

    const { data: updated, error: updateError } = await db
      .from('valuations')
      .update({ photo_analysis: photoAnalysis })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      console.error('[analyze-photos] DB update error:', updateError.message);
      return res.status(500).json({ error: tt('Error al guardar análisis') });
    }

    return res.status(200).json({
      ok: true,
      data: photoAnalysis,
      valuation: updated,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error desconocido';
    console.error('[analyze-photos] Gemini error:', msg);

    if (msg.includes('fetch') || msg.includes('storage') || msg.includes('image')) {
      return res.status(502).json({
        error: tt('No se pudieron procesar las fotos. Verifica que el bucket sea público en Supabase.'),
      });
    }

    return res.status(502).json({ error: tt('Error al conectar con el servicio de IA. Intenta de nuevo.') });
  }
}
