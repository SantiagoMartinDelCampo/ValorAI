/**
 * /api/valuations/[id]/negotiate
 *
 * POST { scenario } — Asistente de negociación (Gemini 3.5 Flash, thinking).
 * Genera estrategia, puntos de leverage, contraoferta y scripts listos para enviar.
 * Feature del plan Agencia (cuota 'negotiation' = 0 en los demás planes).
 *
 * SEGURIDAD: sesión válida · ownership · valuación completa · cuota antes de la IA.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { z } from 'zod';
import { getServiceClient } from '@/lib/supabase';
import { checkAndIncrementUsage } from '@/lib/usage';
import { getNegotiationModel, generateJson } from '@/lib/gemini';

const Schema = z.object({
  scenario: z.string().max(2000).optional().nullable(),
});

const SYSTEM_PROMPT = `Eres un asesor experto en negociación inmobiliaria en México.
Ayudas a agentes a cerrar mejores tratos: defender el precio, manejar objeciones y proponer contraofertas.

INSTRUCCIONES:
- Usa el precio estimado y el rango como anclas de la negociación.
- Sé táctico y concreto. Los scripts deben sonar naturales y en español de México.
- No regales valor: protege el margen del vendedor pero mantén el trato vivo.
- Responde ÚNICAMENTE con JSON válido, sin markdown ni backticks.

ESQUEMA DE RESPUESTA:
{
  "summary": <string — lectura de la situación en 2-3 oraciones>,
  "leverage_points": [<string — hasta 4 ventajas a favor del agente/propiedad>],
  "risks": [<string — hasta 3 riesgos o concesiones a evitar>],
  "suggested_counter": <string — contraoferta concreta sugerida (monto/condiciones)>,
  "scripts": [
    { "title": <string — para qué sirve>, "message": <string — mensaje listo para enviar al cliente> }
  ],
  "recommendation": <string — recomendación estratégica final>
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

  const parsed = Schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: tt('Datos inválidos') });
  }

  const db = getServiceClient();

  // Ownership + valuación completa ANTES de cobrar uso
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
    return res.status(400).json({ error: tt('Completa la valuación antes de usar el asistente de negociación.') });
  }

  // Cuota (incrementa atómicamente) — feature del plan Agencia
  let usage;
  try {
    usage = await checkAndIncrementUsage(session.user.id, 'negotiation');
  } catch (err) {
    console.error('[negotiate] usage error:', err);
    return res.status(500).json({ error: tt('Error al verificar límite de uso') });
  }
  if (!usage.allowed) {
    return res.status(usage.limit === 0 ? 403 : 429).json({
      error: usage.limit === 0
        ? tt('El asistente de negociación está disponible en el plan Agencia.')
        : tt('Alcanzaste tu límite de {n} negociaciones este mes.', { n: usage.limit }),
      plan: usage.plan,
      limit: usage.limit,
      resetAt: usage.resetAt,
      upgrade: true,
    });
  }

  const isRenta = valuation.operation_type === 'renta';
  const context = [
    `Operación: ${isRenta ? 'Renta' : 'Venta'}`,
    `Propiedad: ${valuation.property_type} en ${valuation.address}, ${valuation.city}`,
    `Precio estimado: $${Number(valuation.price_estimate).toLocaleString('es-MX')} MXN${isRenta ? '/mes' : ''}`,
    `Rango: $${Number(valuation.price_low).toLocaleString('es-MX')} – $${Number(valuation.price_high).toLocaleString('es-MX')}`,
    `Confianza de valuación: ${valuation.confidence ?? 'n/d'}%`,
    `Tendencia de mercado: ${valuation.market_trend}`,
    valuation.condition ? `Condición: ${valuation.condition}` : '',
  ].filter(Boolean).join('\n');

  const scenario = parsed.data.scenario?.trim()
    ? `\n\nSITUACIÓN PLANTEADA POR EL AGENTE:\n${parsed.data.scenario.trim()}`
    : '\n\nNo se planteó una situación específica: genera una estrategia general para defender el precio y cerrar.';

  try {
    // generateJson reintenta (errores transitorios + JSON inválido),
    // repara JSON truncado y cae a modelo de fallback si hace falta.
    const data = await generateJson(
      getNegotiationModel,
      `${SYSTEM_PROMPT}\n\nDATOS:\n${context}${scenario}${langNote}`,
      { label: 'negotiate' }
    );

    return res.status(200).json({ ok: true, data, usage: { remaining: usage.remaining, limit: usage.limit } });
  } catch (err: unknown) {
    console.error('[negotiate] Gemini error:', err instanceof Error ? err.message : err);
    return res.status(502).json({ error: tt('Error al conectar con el servicio de IA. Intenta de nuevo.') });
  }
}
