/**
 * /api/valuations/[id]/describe
 *
 * POST — Genera descripción profesional para listing usando Gemini 2.5 Flash Vision.
 * Analiza las fotos ya subidas a Supabase Storage + datos de la propiedad.
 *
 * SEGURIDAD:
 * - Requiere sesión NextAuth válida
 * - Verifica ownership de la valuación
 * - Verifica límite de descripciones del plan antes de llamar a Gemini
 * - Las imágenes se descargan en el servidor (nunca expone keys al cliente)
 * - Validación de magic numbers pendiente en photos.ts
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { getServiceClient } from '@/lib/supabase';
import { checkAndIncrementUsage } from '@/lib/usage';
import { getVisionModel, urlToImagePart } from '@/lib/gemini';

const SYSTEM_PROMPT = `Eres un experto en marketing inmobiliario en México, especializado en escribir
descripciones atractivas para anuncios en Inmuebles24, Lamudi y Vivanuncios.

ESTILO:
- Profesional pero cálido, dirigido a compradores o arrendatarios mexicanos
- Máximo 250 palabras, sin listas ni viñetas — solo párrafos fluidos
- Destaca puntos de venta visibles en las fotos
- Usa lenguaje positivo que evoque aspiración y confort
- Cierra con una frase sutil de llamada a la acción
- Español neutro (México), sin regionalismos extremos

IMPORTANTE: Solo describe lo que puedes ver claramente en las fotos. No inventes.`;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  // ── Autenticación ──────────────────────────────────────────────────────────
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  const { id } = req.query as { id: string };
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID inválido' });
  }

  // ── Verificar límite de uso ────────────────────────────────────────────────
  let usageResult;
  try {
    usageResult = await checkAndIncrementUsage(session.user.id, 'descriptions');
  } catch (err) {
    console.error('[describe] Usage check error:', err);
    return res.status(500).json({ error: 'Error al verificar límite de uso' });
  }

  if (!usageResult.allowed) {
    const msgs: Record<string, string> = {
      trial: 'Has agotado tus 3 descripciones del trial. Activa un plan para continuar.',
      starter: `Alcanzaste tu límite de ${usageResult.limit} descripciones este mes.`,
      pro: `Alcanzaste tu límite de ${usageResult.limit} descripciones este mes.`,
      agencia: `Alcanzaste tu límite de ${usageResult.limit} descripciones este mes.`,
    };
    return res.status(429).json({
      error: msgs[usageResult.plan] ?? 'Límite de uso alcanzado',
      plan: usageResult.plan,
      limit: usageResult.limit,
      resetAt: usageResult.resetAt,
      upgrade: true,
    });
  }

  const db = getServiceClient();

  // ── Obtener valuación con fotos ────────────────────────────────────────────
  const { data: valuation, error: fetchError } = await db
    .from('valuations')
    .select('*')
    .eq('id', id)
    .eq('user_id', session.user.id)
    .single();

  if (fetchError || !valuation) {
    return res.status(404).json({ error: 'Valuación no encontrada' });
  }

  const photos: string[] = Array.isArray(valuation.photos) ? valuation.photos : [];

  if (!photos.length) {
    return res.status(400).json({
      error: 'Esta valuación no tiene fotos. Sube al menos una foto para generar la descripción.',
    });
  }

  // Máximo 5 fotos para controlar costo de tokens (imágenes son costosas)
  const photosToUse = photos.slice(0, 5);

  // ── Construir contexto textual ─────────────────────────────────────────────
  const propertyContext = buildPropertyContext(valuation);

  try {
    // Descargar imágenes y convertir a base64 (Gemini requiere inlineData para URLs externas)
    const imageParts = await Promise.all(photosToUse.map(url => urlToImagePart(url)));

    const model = getVisionModel();
    const result = await model.generateContent([
      SYSTEM_PROMPT,
      ...imageParts,
      `DATOS DE LA PROPIEDAD:\n${propertyContext}\n\nGenera la descripción para listing inmobiliario:`,
    ]);

    const description = result.response.text().trim();

    if (!description) {
      return res.status(502).json({ error: 'Gemini no pudo generar una descripción. Intenta de nuevo.' });
    }

    // ── Guardar descripción en DB ──────────────────────────────────────────
    const { data: updated, error: updateError } = await db
      .from('valuations')
      .update({ ai_description: description })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      console.error('[describe] DB update error:', updateError.message);
      return res.status(500).json({ error: 'Error al guardar la descripción' });
    }

    return res.status(200).json({
      ok: true,
      description,
      data: updated,
      photos_analyzed: photosToUse.length,
      usage: {
        remaining: usageResult.remaining,
        limit: usageResult.limit,
        resetAt: usageResult.resetAt,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error desconocido';
    console.error('[describe] Gemini Vision error:', msg);

    if (msg.includes('fetch') || msg.includes('storage') || msg.includes('image')) {
      return res.status(502).json({
        error: 'No se pudieron procesar las fotos. Verifica que el bucket "property-photos" sea público en Supabase.',
      });
    }

    return res.status(502).json({ error: 'Error al conectar con el servicio de IA. Intenta de nuevo.' });
  }
}

// ─── Helper ───────────────────────────────────────────────────────────────────
function buildPropertyContext(v: Record<string, unknown>): string {
  const lines: string[] = [
    `Tipo: ${v.property_type}`,
    `Ubicación: ${v.city}, ${v.state}`,
    `Superficie total: ${v.sqm_total} m²`,
  ];
  if (v.sqm_built)         lines.push(`Superficie construida: ${v.sqm_built} m²`);
  if (v.bedrooms != null)  lines.push(`Recámaras: ${v.bedrooms}`);
  if (v.bathrooms != null) lines.push(`Baños: ${v.bathrooms}`);
  if (v.parking)           lines.push(`Estacionamientos: ${v.parking}`);
  if (v.age_years != null) lines.push(`Antigüedad: ${v.age_years} años`);
  if (v.condition)         lines.push(`Condición: ${v.condition}`);
  const amenities = v.amenities as string[];
  if (amenities?.length)   lines.push(`Amenidades: ${amenities.join(', ')}`);
  if (v.notes)             lines.push(`Notas del agente: ${v.notes}`);
  return lines.join('\n');
}
