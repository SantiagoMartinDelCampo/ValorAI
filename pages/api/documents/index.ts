/**
 * /api/documents
 * GET  → lista de documentos procesados del usuario
 * POST → sube un documento (imagen o PDF), lo procesa con OCR (Gemini Vision)
 *        y guarda los campos extraídos.
 *
 * SEGURIDAD:
 * - Requiere sesión NextAuth válida
 * - Verifica límite de uso (document_ocr) antes de llamar a la IA
 * - El archivo se procesa en memoria (no se persiste el binario)
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { getServiceClient } from '@/lib/supabase';
import { checkAndIncrementUsage } from '@/lib/usage';
import { getDocumentModel, bufferToPart } from '@/lib/gemini';
import { parseMultipart } from '@/lib/multipart';

export const config = { api: { bodyParser: false } };

const SYSTEM_PROMPT = `Eres un asistente experto en documentos inmobiliarios y notariales de México
(escrituras, boletas prediales, contratos de arrendamiento, comprobantes de domicilio).

Tu tarea: leer el documento y extraer los datos clave en JSON.

INSTRUCCIONES:
- Identifica el tipo de documento.
- Extrae solo campos que aparezcan claramente. No inventes valores.
- Asigna confianza por campo según qué tan legible/explícito está el dato.
- Para montos usa formato con separador de miles y símbolo $ (ej: "$1,250,000 MXN").

Responde ÚNICAMENTE con JSON válido:
{
  "doc_type": "escritura" | "predial" | "contrato" | "comprobante" | "otro",
  "fields": [
    { "label": <string — nombre del campo>, "value": <string>, "confidence": "alta" | "media" | "baja" }
  ]
}`;

const ALLOWED = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  const db = getServiceClient();

  // ── GET: listar documentos ─────────────────────────────────────────────────
  if (req.method === 'GET') {
    const { data, error } = await db
      .from('documents')
      .select('id, name, doc_type, fields, status, created_at')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      console.error('[documents:GET]', error.message);
      return res.status(500).json({ error: 'Error al cargar documentos' });
    }
    return res.status(200).json({ ok: true, data: data ?? [] });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  // ── POST: procesar documento ───────────────────────────────────────────────
  let parsed;
  try {
    parsed = await parseMultipart(req);
  } catch (e) {
    return res.status(400).json({ error: 'Error al procesar el archivo' });
  }

  const file = parsed.files[0];
  if (!file) {
    return res.status(400).json({ error: 'No se recibió ningún archivo' });
  }
  if (!ALLOWED.includes(file.contentType)) {
    return res.status(400).json({ error: 'Tipo no permitido (solo PDF, JPG, PNG, WebP)' });
  }
  if (file.data.length > 15 * 1024 * 1024) {
    return res.status(400).json({ error: 'El archivo excede 15MB' });
  }

  // Verificar cuota (incrementa atómicamente)
  let usage;
  try {
    usage = await checkAndIncrementUsage(session.user.id, 'document_ocr');
  } catch (err) {
    console.error('[documents] usage error:', err);
    return res.status(500).json({ error: 'Error al verificar límite de uso' });
  }
  if (!usage.allowed) {
    return res.status(429).json({
      error: usage.plan === 'trial'
        ? 'Has agotado tus análisis de documentos del trial. Activa un plan para continuar.'
        : `Alcanzaste tu límite de ${usage.limit} documentos este mes.`,
      plan: usage.plan,
      limit: usage.limit,
      resetAt: usage.resetAt,
      upgrade: true,
    });
  }

  try {
    const model = getDocumentModel();
    const result = await model.generateContent([
      SYSTEM_PROMPT,
      bufferToPart(file.data, file.contentType),
      'Extrae los datos de este documento:',
    ]);

    const raw = result.response.text();
    let extracted: { doc_type?: string; fields?: unknown[] };
    try {
      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) throw new Error('No JSON');
      extracted = JSON.parse(match[0]);
    } catch {
      console.error('[documents] JSON parse error:', raw.slice(0, 300));
      return res.status(502).json({ error: 'No se pudieron extraer los datos. Intenta con una imagen más clara.' });
    }

    const fields = Array.isArray(extracted.fields) ? extracted.fields : [];

    const { data: saved, error: saveErr } = await db
      .from('documents')
      .insert({
        user_id:  session.user.id,
        name:     file.filename,
        doc_type: extracted.doc_type ?? 'otro',
        fields,
        status:   'procesado',
      })
      .select('id, name, doc_type, fields, status, created_at')
      .single();

    if (saveErr) {
      console.error('[documents] save error:', saveErr.message);
      return res.status(500).json({ error: 'Error al guardar el documento' });
    }

    return res.status(200).json({ ok: true, data: saved });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error desconocido';
    console.error('[documents] OCR error:', msg);
    return res.status(502).json({ error: 'Error al procesar el documento con IA. Intenta de nuevo.' });
  }
}
