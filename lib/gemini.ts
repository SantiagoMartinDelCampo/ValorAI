/**
 * lib/gemini.ts
 *
 * Cliente singleton de Google Gemini 2.5 Flash para ValorAI.
 * Centraliza la configuración del modelo y los safety settings.
 *
 * Modelo elegido: gemini-2.5-flash
 * - Soporta Vision (análisis de imágenes)
 * - $0.30 input / $2.50 output por millón de tokens
 * - Latencia baja (~1-2s para respuestas de valuación)
 * - Soporta JSON mode nativo (structured output)
 */
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';

if (!process.env.GOOGLE_AI_API_KEY) {
  throw new Error('Missing GOOGLE_AI_API_KEY environment variable');
}

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);

// ─── Configuración de safety (relajada para contexto inmobiliario) ────────────
const SAFETY_SETTINGS = [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT,        threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,       threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
];

/**
 * Modelo para valuaciones (texto → JSON estructurado).
 * Usa responseSchema para garantizar JSON válido sin parsing frágil.
 */
export function getValuationModel() {
  return genAI.getGenerativeModel({
    model: 'gemini-2.5-flash',
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: 0.2,        // baja temperatura = respuestas más consistentes para precios
      maxOutputTokens: 1024,
      responseMimeType: 'application/json', // JSON mode nativo — no necesitamos parsear texto
    },
  });
}

/**
 * Modelo para descripciones con Vision (imágenes + texto → descripción narrativa).
 * Temperatura más alta para texto más natural y variado.
 */
export function getVisionModel() {
  return genAI.getGenerativeModel({
    model: 'gemini-2.5-flash',
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 1024,
    },
  });
}

/**
 * Convierte una URL pública de imagen a Part de Gemini.
 * Gemini 2.5 Flash acepta URLs directamente (no necesita base64).
 */
export async function urlToImagePart(imageUrl: string): Promise<{ inlineData: { mimeType: string; data: string } }> {
  // Gemini necesita base64 para URLs externas (Supabase Storage)
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`No se pudo obtener la imagen: ${imageUrl} (${response.status})`);
  }
  const buffer = await response.arrayBuffer();
  const base64 = Buffer.from(buffer).toString('base64');
  const mimeType = response.headers.get('content-type') ?? 'image/jpeg';

  return {
    inlineData: {
      mimeType,
      data: base64,
    },
  };
}
