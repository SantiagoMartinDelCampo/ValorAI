/**
 * lib/social-copy.ts
 * Prompt y saneado para generar el texto de un post inmobiliario por plataforma.
 */
import type { Valuation } from '@/lib/types';

export type SocialPlatform = 'facebook' | 'instagram';

export const MAX_POST_CHARS = 2200;

const PLATFORM_STYLE: Record<SocialPlatform, string> = {
  facebook:
    'Facebook: tono cercano, 3–5 frases cortas y un cierre con llamada a la acción (por ejemplo "Escríbeme por mensaje para agendar tu visita"). Máximo 2 hashtags.',
  instagram:
    'Instagram: primera línea que enganche, párrafos muy cortos separados por línea en blanco, cierre con llamada a la acción y entre 5 y 8 hashtags relevantes al final (zona, tipo de propiedad, "bienesraices").',
};

const SYSTEM_PROMPT = `Eres un agente inmobiliario en México redactando una publicación para redes sociales.

REGLAS:
- Español de México, claro y atractivo. Texto plano (sin markdown). Emojis: como máximo 3, solo si aportan.
- Usa ÚNICAMENTE los datos de la propiedad que se te dan. NUNCA inventes características, cercanías, escuelas ni precios.
- NO incluyas la calle ni el número exacto: menciona solo colonia/zona o ciudad.
- NO uses superlativos ni afirmaciones de ubicación o mercado ("zona más buscada", "excelente ubicación", "oportunidad única") salvo que estén en los datos.
- Respeta la condición tal como viene (si dice "bueno", no escribas "excelente" ni "impecable").
- La "Descripción ya redactada" puede exagerar: úsala solo para hechos, no para adjetivos.
- Si se indica un precio, preséntalo como "Precio sugerido"; si es renta, indica "al mes".
- Devuelve únicamente el texto de la publicación, sin comillas ni explicaciones.`;

function money(n: number | null | undefined) {
  return n ? `$${Math.round(n).toLocaleString('es-MX')} MXN` : null;
}

export function buildSocialPrompt(v: Valuation, platform: SocialPlatform, locale: 'es' | 'en' = 'es'): string {
  const facts = [
    `Operación: ${v.operation_type === 'renta' ? 'Renta' : 'Venta'}`,
    `Tipo: ${v.property_type}`,
    `Ubicación: ${[v.city, v.state].filter(Boolean).join(', ')}`,
    v.sqm_total ? `Terreno: ${v.sqm_total} m²` : null,
    v.sqm_built ? `Construcción: ${v.sqm_built} m²` : null,
    v.bedrooms ? `Recámaras: ${v.bedrooms}` : null,
    v.bathrooms ? `Baños: ${v.bathrooms}` : null,
    v.parking ? `Estacionamientos: ${v.parking}` : null,
    v.age_years != null ? `Antigüedad: ${v.age_years} años` : null,
    v.condition ? `Condición: ${v.condition}` : null,
    v.amenities?.length ? `Amenidades: ${v.amenities.join(', ')}` : null,
    money(v.price_estimate) ? `Precio sugerido: ${money(v.price_estimate)}${v.operation_type === 'renta' ? ' al mes' : ''}` : null,
    v.ai_description ? `Descripción ya redactada (úsala como base, resúmela): ${v.ai_description.slice(0, 900)}` : null,
  ].filter(Boolean);

  return `${SYSTEM_PROMPT}

PLATAFORMA — ${PLATFORM_STYLE[platform]}
${locale === 'en' ? 'IMPORTANT: write the post in ENGLISH.\n' : ''}
DATOS DE LA PROPIEDAD:
${facts.join('\n')}

Escribe la publicación:`;
}

/** Limpia la respuesta del modelo y la limita al máximo de la plataforma. */
export function cleanSocialCopy(raw: string): string | null {
  const text = raw
    .replace(/^```[a-z]*\n?|```$/gim, '')
    .replace(/^["“”]+|["“”]+$/g, '')
    .replace(/\*\*|__/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (text.length < 30) return null;
  return text.length > MAX_POST_CHARS ? text.slice(0, MAX_POST_CHARS - 1).trimEnd() + '…' : text;
}
