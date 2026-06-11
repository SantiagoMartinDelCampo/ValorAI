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
 * Modelo avanzado configurable por env var, con fallback automático.
 * Si gemini-3.5-flash no existe / es renombrado en la API, las llamadas
 * hechas con generateWithFallback() reintentan con FALLBACK_MODEL en vez
 * de fallar silenciosamente en producción.
 */
const ADVANCED_MODEL = process.env.GEMINI_ADVANCED_MODEL ?? 'gemini-3.5-flash';
const FALLBACK_MODEL = 'gemini-2.5-flash';

/** ¿El error indica que el modelo no existe o no está disponible? */
function isModelUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /not found|does not exist|is not supported|invalid model|404/i.test(msg);
}

/** ¿El error es transitorio (sobrecarga, rate limit, error interno de Google)? */
function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /429|500|503|overloaded|deadline|timeout|temporarily|resource.?exhausted|internal error/i.test(msg);
}

type GeminiModel = ReturnType<typeof genAI.getGenerativeModel>;
type GeminiRequest = Parameters<GeminiModel['generateContent']>[0];
type ModelFactory = (modelName?: string) => GeminiModel;

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/**
 * Extrae y parsea el primer objeto JSON balanceado de una respuesta del modelo.
 * Tolera: code fences (```json), texto antes/después, comas finales, y JSON
 * truncado por límite de tokens (cierra strings/llaves/corchetes abiertos).
 */
export function extractJson<T = Record<string, unknown>>(raw: string): T {
  let text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');

  const start = text.indexOf('{');
  if (start === -1) throw new Error('No se encontró JSON en la respuesta');
  text = text.slice(start);

  // Recorrer balanceando llaves/corchetes, respetando strings
  let depth = 0, inStr = false, esc = false, end = -1;
  const stack: string[] = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (esc) { esc = false; continue; }
    if (ch === '\\') { if (inStr) esc = true; continue; }
    if (ch === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (ch === '{' || ch === '[') { stack.push(ch); depth++; }
    else if (ch === '}' || ch === ']') { stack.pop(); depth--; if (depth === 0) { end = i; break; } }
  }

  let candidate: string;
  if (end !== -1) {
    candidate = text.slice(0, end + 1);
  } else {
    // Truncado: cerrar string abierto y llaves/corchetes pendientes
    candidate = text;
    if (inStr) candidate += '"';
    // Eliminar último fragmento incompleto tras la última coma de nivel válido
    candidate = candidate.replace(/,\s*"[^"]*$/, '').replace(/,\s*$/, '');
    while (stack.length) {
      const open = stack.pop();
      candidate += open === '{' ? '}' : ']';
    }
  }

  // Comas finales antes de } o ]
  candidate = candidate.replace(/,(\s*[}\]])/g, '$1');

  return JSON.parse(candidate) as T;
}

/**
 * Llamada robusta a Gemini que devuelve JSON parseado.
 *
 * Garantías:
 * - Reintenta automáticamente en errores transitorios (429/500/503/overloaded)
 * - Cae al modelo de fallback si el modelo solicitado no existe
 * - Repara JSON truncado o con texto extra antes de rendirse
 * - Si tras todos los intentos falla, lanza Error con mensaje accionable
 *   (los endpoints lo convierten en 502 con texto amable)
 */
export async function generateJson<T = Record<string, unknown>>(
  factory: ModelFactory,
  request: GeminiRequest,
  opts: { label?: string; attempts?: number } = {},
): Promise<T> {
  const { label = 'gemini', attempts = 3 } = opts;
  let lastErr: unknown;
  let useFallbackModel = false;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const model = useFallbackModel ? factory(FALLBACK_MODEL) : factory();
      const result = await model.generateContent(request);
      const raw = result.response.text();

      try {
        return extractJson<T>(raw);
      } catch (parseErr) {
        const finish = result.response.candidates?.[0]?.finishReason;
        console.error(`[${label}] intento ${attempt}: JSON inválido (finishReason=${finish}). Raw(300): ${raw.slice(0, 300)}`);
        lastErr = parseErr;
        // JSON malo suele ser estocástico → reintentar tiene buen ROI
        continue;
      }
    } catch (err) {
      lastErr = err;
      if (isModelUnavailableError(err) && !useFallbackModel) {
        console.warn(`[${label}] modelo no disponible — cambiando a ${FALLBACK_MODEL}`);
        useFallbackModel = true;
        continue; // reintento inmediato con el modelo de fallback
      }
      if (isTransientError(err) && attempt < attempts) {
        const wait = 800 * attempt;
        console.warn(`[${label}] error transitorio (intento ${attempt}/${attempts}), reintento en ${wait}ms`);
        await sleep(wait);
        continue;
      }
      console.error(`[${label}] error no recuperable:`, err instanceof Error ? err.message : err);
      break;
    }
  }

  throw new Error(
    `[${label}] El servicio de IA no devolvió una respuesta válida tras ${attempts} intentos: ` +
    (lastErr instanceof Error ? lastErr.message : String(lastErr))
  );
}

/**
 * Igual que generateJson pero para respuestas de texto libre
 * (descripciones, bot de WhatsApp, follow-ups).
 */
export async function generateText(
  factory: ModelFactory,
  request: GeminiRequest,
  opts: { label?: string; attempts?: number } = {},
): Promise<string> {
  const { label = 'gemini', attempts = 3 } = opts;
  let lastErr: unknown;
  let useFallbackModel = false;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const model = useFallbackModel ? factory(FALLBACK_MODEL) : factory();
      const result = await model.generateContent(request);
      const text = result.response.text().trim();
      if (text) return text;
      lastErr = new Error('Respuesta vacía del modelo');
      continue;
    } catch (err) {
      lastErr = err;
      if (isModelUnavailableError(err) && !useFallbackModel) {
        useFallbackModel = true;
        continue;
      }
      if (isTransientError(err) && attempt < attempts) {
        await sleep(800 * attempt);
        continue;
      }
      break;
    }
  }

  throw new Error(
    `[${label}] El servicio de IA no devolvió texto tras ${attempts} intentos: ` +
    (lastErr instanceof Error ? lastErr.message : String(lastErr))
  );
}

/**
 * @deprecated Usa generateJson / generateText. Se conserva por compatibilidad.
 */
export async function generateWithFallback(
  factory: ModelFactory,
  request: GeminiRequest,
) {
  try {
    return await factory().generateContent(request);
  } catch (err) {
    if (!isModelUnavailableError(err)) throw err;
    console.warn(`[gemini] Modelo avanzado "${ADVANCED_MODEL}" no disponible — fallback a ${FALLBACK_MODEL}`);
    return await factory(FALLBACK_MODEL).generateContent(request);
  }
}

/**
 * Valuación predictiva 6/12 meses — thinking habilitado para análisis de tendencias.
 */
export function getPredictiveModel(modelName: string = ADVANCED_MODEL) {
  return genAI.getGenerativeModel({
    model: modelName,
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
export function getReportModel(modelName: string = ADVANCED_MODEL) {
  return genAI.getGenerativeModel({
    model: modelName,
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
export function getNegotiationModel(modelName: string = ADVANCED_MODEL) {
  return genAI.getGenerativeModel({
    model: modelName,
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: 0.5,
      // Budget amplio: thinking (~2000) + JSON deben caber juntos.
      // 6144 truncaba respuestas largas → JSON inválido en el asistente.
      maxOutputTokens: 8192,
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
