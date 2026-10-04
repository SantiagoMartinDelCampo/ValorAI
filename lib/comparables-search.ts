/**
 * lib/comparables-search.ts
 * Busca comparables reales en portales inmobiliarios con Gemini + Google Search.
 *
 * Las sugerencias NUNCA se guardan solas: el agente revisa el enlace de cada una
 * y elige cuáles agregar. Aquí solo se buscan, validan y limpian.
 */
import { z } from 'zod';
import { extractJson } from '@/lib/gemini';
import type { Valuation } from '@/lib/types';

export interface SuggestedComparable {
  address: string;
  price: number;
  sqm: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  source: string | null;
  url: string | null;
}

const MAX_SUGGESTIONS = 8;
const SEARCH_MODEL = process.env.GEMINI_SEARCH_MODEL ?? 'gemini-2.5-flash';
const SEARCH_TIMEOUT_MS = 110_000;
const GOOGLE_REDIRECT_HOST = 'vertexaisearch.cloud.google.com';

const nullableNumber = z.preprocess(v => (v === 0 || v === '' || v === undefined ? null : v), z.number().positive().nullable());

const RawSchema = z.object({
  comparables: z.array(
    z.object({
      address: z.string().min(3).max(300),
      price: z.number().positive(),
      sqm: nullableNumber.optional(),
      bedrooms: z.preprocess(v => (v === 0 ? null : v), z.number().int().min(0).max(50).nullable()).optional(),
      bathrooms: z.preprocess(v => (v === 0 ? null : v), z.number().min(0).max(50).nullable()).optional(),
      source: z.string().max(100).nullable().optional(),
      url: z.string().max(1000).nullable().optional(),
    }),
  ),
});

export function buildSearchPrompt(v: Valuation): string {
  const isRenta = v.operation_type === 'renta';
  const facts = [
    `Tipo: ${v.property_type}`,
    `Ubicación: ${[v.address, v.city, v.state].filter(Boolean).join(', ')}`,
    v.sqm_built ? `Construcción: ${v.sqm_built} m²` : null,
    v.sqm_total ? `Terreno/superficie total: ${v.sqm_total} m²` : null,
    v.bedrooms ? `Recámaras: ${v.bedrooms}` : null,
    v.bathrooms ? `Baños: ${v.bathrooms}` : null,
    v.parking ? `Estacionamientos: ${v.parking}` : null,
  ].filter(Boolean);

  return `Busca anuncios ACTUALES en portales inmobiliarios de México (Inmuebles24, Vivanuncios, Lamudi, Propiedades.com, Mercado Libre Inmuebles) de propiedades en ${isRenta ? 'RENTA' : 'VENTA'} comparables a esta:
${facts.map(f => `- ${f}`).join('\n')}

REGLAS:
- Haz como máximo 3 búsquedas. Prioriza la misma colonia o zona; si no hay suficientes, amplía a colonias vecinas de la misma ciudad.
- Devuelve de 4 a ${MAX_SUGGESTIONS} anuncios REALES que aparezcan en los resultados. NO inventes ninguno ni completes datos que no veas: si falta el dato, usa null.
- Para cada uno: dirección o colonia, precio en MXN${isRenta ? ' MENSUAL' : ''}, m² construidos, recámaras, baños, portal y la URL del anuncio.
- Responde ÚNICAMENTE con JSON: {"comparables":[{"address":"","price":0,"sqm":0,"bedrooms":0,"bathrooms":0,"source":"","url":""}]}. Si no encuentras datos fiables, devuelve {"comparables":[]}.`;
}

function isHttpUrl(u: string | null | undefined): u is string {
  if (!u) return false;
  try {
    const { protocol } = new URL(u);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Valida y limpia la respuesta del modelo.
 * - descarta precios fuera de 0.3×–3× de la estimación (datos mal leídos)
 * - descarta m² fuera de 0.4×–2.5× de la propiedad
 * - elimina duplicados por URL o dirección
 */
export function parseSearchedComparables(text: string, v: Pick<Valuation, 'price_estimate' | 'sqm_built' | 'sqm_total'>): SuggestedComparable[] {
  let parsed: z.infer<typeof RawSchema>;
  try {
    parsed = RawSchema.parse(extractJson(text));
  } catch {
    return [];
  }

  const estimate = v.price_estimate ?? null;
  const ownSqm = v.sqm_built ?? v.sqm_total ?? null;
  const seen = new Set<string>();
  const out: SuggestedComparable[] = [];

  for (const c of parsed.comparables) {
    if (estimate && (c.price < estimate * 0.3 || c.price > estimate * 3)) continue;
    const sqm = c.sqm ?? null;
    if (sqm && ownSqm && (sqm < ownSqm * 0.4 || sqm > ownSqm * 2.5)) continue;

    const url = isHttpUrl(c.url) ? c.url : null;
    const key = url ?? c.address.toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(key)) continue;
    seen.add(key);

    out.push({
      address: c.address.trim(),
      price: Math.round(c.price),
      sqm,
      bedrooms: c.bedrooms ?? null,
      bathrooms: c.bathrooms ?? null,
      source: c.source?.trim() || null,
      url,
    });
    if (out.length >= MAX_SUGGESTIONS) break;
  }
  return out;
}

/** Los enlaces de grounding son redirecciones de Google; seguimos UN salto para mostrar el anuncio real. */
async function resolveGoogleRedirect(url: string): Promise<string> {
  try {
    if (new URL(url).hostname !== GOOGLE_REDIRECT_HOST) return url;
    const res = await fetch(url, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(5000) });
    const location = res.headers.get('location');
    return isHttpUrl(location) ? location : url;
  } catch {
    return url;
  }
}

export async function searchComparables(v: Valuation): Promise<SuggestedComparable[]> {
  const key = process.env.GOOGLE_AI_API_KEY;
  if (!key) throw new Error('Falta GOOGLE_AI_API_KEY');

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${SEARCH_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: buildSearchPrompt(v) }] }],
      tools: [{ google_search: {} }],
      generationConfig: { temperature: 0.1 },
    }),
    signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
  });

  const body = await res.json();
  if (!res.ok) {
    throw new Error(`Gemini ${res.status}: ${body?.error?.message ?? 'error desconocido'}`);
  }

  const parts: { text?: string }[] = body?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.map(p => p.text ?? '').join('');
  const suggestions = parseSearchedComparables(text, v);
  console.info(
    `[comparables:search] modelo=${SEARCH_MODEL} consultas=${JSON.stringify(body?.candidates?.[0]?.groundingMetadata?.webSearchQueries ?? [])} ` +
      `texto=${text.length}c aceptados=${suggestions.length}` +
      (suggestions.length === 0 ? ` raw=${text.slice(0, 600).replace(/\s+/g, ' ')}` : ''),
  );

  return Promise.all(
    suggestions.map(async s => ({ ...s, url: s.url ? await resolveGoogleRedirect(s.url) : null })),
  );
}
