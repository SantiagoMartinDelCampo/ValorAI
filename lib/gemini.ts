/**
 * lib/gemini.ts
 *
 * Arquitectura híbrida de modelos Gemini para ValorAI:
 *
 * gemini-2.5-flash  →  valuaciones base, descripciones, posts, follow-ups,
 *                       OCR, bot WhatsApp, lead scoring, matching, análisis de mercado
 *                       $0.30 input / $2.50 output por millón de tokens
 *
 * gemini-3.5-flash  →  valuación predictiva, contenido de reporte PDF,
 *                       asistente de negociación (razonamiento complejo)
 *                       $1.50 input / $9.00 output por millón de tokens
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

// ─── Modelos Gemini 2.5 Flash (commodity tasks) ───────────────────────────────

/**
 * Valuaciones base venta/renta — texto → JSON estructurado.
 * thinking deshabilitado para latencia baja y costo mínimo.
 */
export function getValuationModel() {
  return genAI.getGenerativeModel({
    model: 'gemini-2.5-flash',
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json',
      // Thinking deshabilitado: evita que los tokens de razonamiento
      // consuman el límite de output y corten el JSON.
      // @ts-expect-error thinkingConfig disponible en 2.5 Flash
      thinkingConfig: { thinkingBudget: 0 },
    },
  });
}

/**
 * Vision 2.5 Flash para valuación por foto y OCR de documentos.
 * Temperatura más alta para narrativa de descripción.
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
 * Generación de texto: descripciones, posts, follow-ups, lead scoring, matching.
 * thinking deshabilitado — no requieren razonamiento profundo.
 */
export function getTextModel() {
  return genAI.getGenerativeModel({
    model: 'gemini-2.5-flash',
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: 0.5,
      maxOutputTokens: 1500,
      // Thinking deshabilitado: con thinking activo los tokens de razonamiento
      // consumían el presupuesto y truncaban la respuesta (lead scoring, bot).
      // @ts-expect-error thinkingConfig disponible en 2.5 Flash
      thinkingConfig: { thinkingBudget: 0 },
    },
  });
}

// ─── Modelos Gemini 3.5 Flash (razonamiento complejo) ────────────────────────

/**
 * Valuación predictiva 6/12 meses — thinking habilitado para análisis de tendencias.
 */
export function getPredictiveModel() {
  return genAI.getGenerativeModel({
    model: 'gemini-3.5-flash',
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: 0.3,
      // Budget amplio: el thinking (≈2500) y el JSON deben caber juntos.
      // Con 4096 se truncaba; 8192 da holgura para ambos.
      maxOutputTokens: 8192,
      responseMimeType: 'application/json',
      // @ts-expect-error thinkingConfig disponible en 3.5 Flash
      thinkingConfig: { thinkingBudget: 2500 },
    },
  });
}

/**
 * Contenido de reporte PDF profesional — prosa estructurada de alta calidad.
 */
export function getReportModel() {
  return genAI.getGenerativeModel({
    model: 'gemini-3.5-flash',
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 3000,
      // @ts-expect-error thinkingConfig disponible en 3.5 Flash
      thinkingConfig: { thinkingBudget: 2000 },
    },
  });
}

/**
 * Asistente de negociación — lógica táctica, análisis de leverage, scripts.
 */
export function getNegotiationModel() {
  return genAI.getGenerativeModel({
    model: 'gemini-3.5-flash',
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: 0.5,
      // Budget amplio: thinking (~2000) + JSON deben caber juntos.
      maxOutputTokens: 6144,
      responseMimeType: 'application/json',
      // @ts-expect-error thinkingConfig disponible en 3.5 Flash
      thinkingConfig: { thinkingBudget: 2000 },
    },
  });
}

/**
 * OCR de documentos (escrituras, prediales, contratos) — Vision → JSON estructurado.
 * Acepta imágenes y PDF. Temperatura baja para extracción fiel.
 */
export function getDocumentModel() {
  return genAI.getGenerativeModel({
    model: 'gemini-2.5-flash',
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json',
      // @ts-expect-error thinkingConfig disponible en 2.5 Flash
      thinkingConfig: { thinkingBudget: 0 },
    },
  });
}

/**
 * Convierte un buffer de archivo a Part inlineData de Gemini (imagen o PDF).
 */
export function bufferToPart(buffer: Buffer, mimeType: string): { inlineData: { mimeType: string; data: string } } {
  return { inlineData: { mimeType, data: buffer.toString('base64') } };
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
