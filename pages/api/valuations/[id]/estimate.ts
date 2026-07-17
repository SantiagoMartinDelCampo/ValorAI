/**
 * /api/valuations/[id]/estimate
 *
 * POST — Genera estimación de precio con Gemini 2.5 Flash.
 *
 * SEGURIDAD:
 * - Requiere sesión NextAuth válida
 * - Verifica ownership de la valuación (user_id)
 * - Verifica límite de uso del plan ANTES de llamar a Gemini (checkAndIncrementUsage)
 * - Incremento atómico del contador — protegido contra race conditions
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { getServiceClient } from '@/lib/supabase';
import { checkAndIncrementUsage } from '@/lib/usage';
import { getValuationModel, generateJson } from '@/lib/gemini';
import { sendFirstValuationEmail } from '@/lib/email';

// ─── Prompt: Valuación de VENTA ───────────────────────────────────────────────
const PROMPT_VENTA = `Eres un experto tasador inmobiliario en México con 20 años de experiencia.
Analiza los datos de la propiedad y devuelve una valuación de VENTA en formato JSON.

INSTRUCCIONES:
- Considera las condiciones del mercado inmobiliario mexicano actual (2026)
- Responde ÚNICAMENTE con JSON válido siguiendo el esquema exacto
- Sé conservador pero realista con los precios

REFERENCIAS DE PRECIOS DE VENTA (CDMX, 2026):
- Zonas premium (Polanco, Santa Fe, Lomas): $80,000-$150,000/m²
- Zonas altas (Condesa, Roma, Del Valle): $50,000-$80,000/m²
- Zonas medias (Coyoacán, Tlalpan, Naucalpan): $25,000-$50,000/m²
- Zonas populares: $10,000-$25,000/m²
Para otras ciudades aplica descuento/premium según corresponda.

ESQUEMA DE RESPUESTA (JSON):
{
  "price_estimate": <número entero en MXN — precio de venta total>,
  "price_low": <número entero en MXN — precio mínimo de venta>,
  "price_high": <número entero en MXN — precio máximo de venta>,
  "price_per_sqm": <número entero en MXN por m²>,
  "annual_yield_pct": null,
  "confidence": <número 0-100>,
  "market_trend": <"alza" | "estable" | "baja">,
  "rationale": <string 2-3 oraciones explicando el precio>,
  "ai_description": <string 3-4 oraciones en español optimizado para listing de VENTA>
}`;

// ─── Prompt: Valuación de RENTA ───────────────────────────────────────────────
const PROMPT_RENTA = `Eres un experto en arrendamiento inmobiliario en México con 20 años de experiencia.
Analiza los datos de la propiedad y devuelve una estimación de PRECIO DE RENTA MENSUAL en formato JSON.

INSTRUCCIONES:
- Considera el mercado de rentas mexicano actual (2026)
- Responde ÚNICAMENTE con JSON válido siguiendo el esquema exacto
- price_estimate, price_low, price_high son la RENTA MENSUAL en MXN (no el precio de venta)
- price_per_sqm es la renta mensual por m² construido
- annual_yield_pct es el rendimiento bruto anual estimado si el propietario compró la propiedad
  (fórmula: renta_anual / valor_estimado_propiedad × 100)

REFERENCIAS DE RENTAS MENSUALES (CDMX, 2026):
- Zonas premium (Polanco, Lomas, Santa Fe): $350-$600/m²/mes construido
- Zonas altas (Condesa, Roma, Del Valle, Nápoles): $200-$350/m²/mes
- Zonas medias (Coyoacán, Naucalpan, Satélite): $100-$200/m²/mes
- Zonas populares: $50-$100/m²/mes
Para otras ciudades como GDL, MTY, QRO aplica factores según mercado local.
Rentas de locales y oficinas son 20-40% más altas por m² que departamentos.

ESQUEMA DE RESPUESTA (JSON):
{
  "price_estimate": <número entero en MXN — renta mensual recomendada>,
  "price_low": <número entero en MXN — renta mínima viable>,
  "price_high": <número entero en MXN — renta máxima posible>,
  "price_per_sqm": <número entero en MXN por m² al mes>,
  "annual_yield_pct": <número decimal — rendimiento bruto anual en % si se conoce el valor de compra, sino estimar>,
  "confidence": <número 0-100>,
  "market_trend": <"alza" | "estable" | "baja">,
  "rationale": <string 2-3 oraciones explicando el precio de renta y el rendimiento>,
  "ai_description": <string 3-4 oraciones en español optimizado para anuncio de RENTA — menciona precio/mes, características y beneficios para el inquilino>
}`;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: tt('Método no permitido') });
  }

  // ── Autenticación ──────────────────────────────────────────────────────────
  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: tt('No autenticado') });
  }

  const { id } = req.query as { id: string };
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: tt('ID inválido') });
  }

  const db = getServiceClient();

  // ── Obtener y verificar la valuación ANTES de cobrar uso ──────────────────
  const { data: valuation, error: fetchError } = await db
    .from('valuations')
    .select('*')
    .eq('id', id)
    .eq('user_id', session.user.id)
    .single();

  if (fetchError || !valuation) {
    return res.status(404).json({ error: tt('Valuación no encontrada') });
  }

  // ── Verificar límite de uso (incrementa atómicamente) ─────────────────────
  let usageResult;
  try {
    usageResult = await checkAndIncrementUsage(session.user.id, 'valuations');
  } catch (err) {
    console.error('[estimate] Usage check error:', err);
    return res.status(500).json({ error: tt('Error al verificar límite de uso') });
  }

  if (!usageResult.allowed) {
    const msgs: Record<string, string> = {
      trial: tt('Has agotado tus {n} valuaciones del trial. Activa un plan para continuar.', { n: usageResult.limit }),
      starter: tt('Alcanzaste tu límite de {n} valuaciones este mes.', { n: usageResult.limit }),
      pro: tt('Alcanzaste tu límite de {n} valuaciones este mes.', { n: usageResult.limit }),
      agencia: tt('Alcanzaste tu límite de {n} valuaciones este mes.', { n: usageResult.limit }),
    };
    return res.status(429).json({
      error: msgs[usageResult.plan] ?? tt('Límite de uso alcanzado'),
      plan: usageResult.plan,
      limit: usageResult.limit,
      resetAt: usageResult.resetAt,
      upgrade: true,
    });
  }

  // ── Llamar a Gemini 2.5 Flash ─────────────────────────────────────────────
  const isRenta = valuation.operation_type === 'renta';
  const prompt  = isRenta ? PROMPT_RENTA : PROMPT_VENTA;
  const verb    = isRenta ? 'Calcula el precio de renta para esta propiedad' : 'Valúa esta propiedad';
  const propertyDesc = buildPropertyDescription(valuation);

  // ── Comparables de mercado (ancla la valuación a datos reales) ────────────
  const { data: comparables } = await db
    .from('comparables')
    .select('address, source, price, sqm, bedrooms, bathrooms, notes')
    .eq('valuation_id', id)
    .order('created_at', { ascending: true })
    .limit(10);

  const compsBlock = buildComparablesBlock(comparables ?? [], isRenta);

  try {
    // generateJson reintenta (errores transitorios + JSON inválido),
    // repara JSON truncado y cae a modelo de fallback si hace falta.
    const estimate = await generateJson(
      getValuationModel,
      `${prompt}${compsBlock}\n\n${verb}:\n\n${propertyDesc}`,
      { label: 'estimate' }
    );

    if (!estimate.price_estimate || !estimate.price_low || !estimate.price_high) {
      return res.status(502).json({ error: tt('Respuesta de IA incompleta. Intenta de nuevo.') });
    }

    // ── Guardar en DB ──────────────────────────────────────────────────────
    const { data: updated, error: updateError } = await db
      .from('valuations')
      .update({
        price_estimate:    Number(estimate.price_estimate),
        price_low:         Number(estimate.price_low),
        price_high:        Number(estimate.price_high),
        price_per_sqm:     Number(estimate.price_per_sqm),
        annual_yield_pct:  estimate.annual_yield_pct != null ? Number(estimate.annual_yield_pct) : null,
        confidence:        Number(estimate.confidence),
        market_trend:      String(estimate.market_trend ?? 'estable'),
        ai_description:    String(estimate.ai_description ?? ''),
        notes:             valuation.notes
          ? valuation.notes + '\n\n[IA]: ' + String(estimate.rationale ?? '')
          : String(estimate.rationale ?? ''),
        status: 'complete',
        // Una regeneración con IA reemplaza cualquier ajuste manual previo
        price_manually_edited: false,
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      console.error('[estimate] DB update error:', updateError.message);
      return res.status(500).json({ error: tt('Error al guardar valuación') });
    }

    // ── Email de primera valuación completada ─────────────────────────────
    // Fire-and-forget: no bloqueamos la respuesta si el email falla.
    try {
      const { data: userRow } = await db
        .from('users')
        .select('email, name, first_valuation_email_sent')
        .eq('id', session.user.id)
        .single();

      if (userRow && !userRow.first_valuation_email_sent) {
        // Marcar como enviado ANTES de enviar (evita dobles envíos en race condition)
        await db
          .from('users')
          .update({ first_valuation_email_sent: true })
          .eq('id', session.user.id);

        await sendFirstValuationEmail(userRow.email, {
          userName:    userRow.name ?? null,
          address:     String(valuation.address ?? ''),
          city:        String(valuation.city ?? ''),
          price:       Number(estimate.price_estimate),
          valuationId: id,
        });
      }
    } catch (emailErr) {
      // El email es best-effort — nunca debe romper la respuesta al usuario
      console.error('[estimate] first_valuation email error:', emailErr);
    }

    return res.status(200).json({
      ok: true,
      data: updated,
      usage: {
        remaining: usageResult.remaining,
        limit: usageResult.limit,
        resetAt: usageResult.resetAt,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error desconocido';
    console.error('[estimate] Gemini error:', msg);
    return res.status(502).json({ error: tt('Error al conectar con el servicio de IA. Intenta de nuevo.') });
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

interface CompRow {
  address: string;
  source: string | null;
  price: number;
  sqm: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  notes: string | null;
}

/**
 * Construye el bloque de comparables para el prompt.
 * Si hay comparables, instruye al modelo a usarlos como ANCLA principal
 * (mucho más confiable que su conocimiento general de precios).
 */
function buildComparablesBlock(comps: CompRow[], isRenta: boolean): string {
  if (!comps.length) return '';

  const unit = isRenta ? 'renta mensual' : 'precio de venta';
  const lines = comps.map((c, i) => {
    const parts = [
      `${i + 1}. ${c.address}`,
      `${unit}: $${Math.round(c.price).toLocaleString('es-MX')} MXN`,
    ];
    if (c.sqm) {
      parts.push(`${c.sqm} m²`);
      parts.push(`$${Math.round(c.price / c.sqm).toLocaleString('es-MX')}/m²`);
    }
    if (c.bedrooms != null)  parts.push(`${c.bedrooms} rec`);
    if (c.bathrooms != null) parts.push(`${c.bathrooms} baños`);
    if (c.source) parts.push(`fuente: ${c.source}`);
    if (c.notes)  parts.push(`nota: ${c.notes}`);
    return parts.join(' · ');
  });

  return `

COMPARABLES REALES DEL MERCADO (proporcionados por el agente — datos verificados):
${lines.join('\n')}

INSTRUCCIÓN CRÍTICA SOBRE COMPARABLES:
- Estos comparables son tu ANCLA principal de precio. Tienen prioridad ABSOLUTA
  sobre las referencias genéricas de precios por zona indicadas arriba.
- Calcula el precio/m² promedio de los comparables y ajusta según las diferencias
  de la propiedad evaluada (condición, antigüedad, amenidades, superficie).
- El price_estimate debe ser consistente con los comparables; justifica en el
  rationale cualquier desviación mayor al 15%.
- Al existir comparables reales, tu confidence debe reflejar mayor certeza
  (típicamente 75-95 según calidad y cantidad de comparables).`;
}

function buildPropertyDescription(v: Record<string, unknown>): string {
  const parts: string[] = [
    `Tipo: ${v.property_type}`,
    `Dirección: ${v.address}, ${v.city}, ${v.state}`,
    `Superficie total: ${v.sqm_total} m²`,
  ];
  if (v.sqm_built)         parts.push(`Superficie construida: ${v.sqm_built} m²`);
  if (v.bedrooms != null)  parts.push(`Recámaras: ${v.bedrooms}`);
  if (v.bathrooms != null) parts.push(`Baños: ${v.bathrooms}`);
  if (v.parking)           parts.push(`Cajones de estacionamiento: ${v.parking}`);
  if (v.age_years != null) parts.push(`Antigüedad: ${v.age_years} años`);
  parts.push(`Condición: ${v.condition}`);
  const amenities = v.amenities as string[];
  if (amenities?.length)   parts.push(`Amenidades: ${amenities.join(', ')}`);
  if (v.notes)             parts.push(`Notas: ${v.notes}`);
  return parts.join('\n');
}
