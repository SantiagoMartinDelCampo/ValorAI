/**
 * lib/whatsapp.ts
 * Cliente de la WhatsApp Cloud API de Meta (Graph API).
 *
 * VARIABLES DE ENTORNO:
 *   WHATSAPP_ACCESS_TOKEN     — token permanente del System User / app
 *   WHATSAPP_PHONE_NUMBER_ID  — ID del número de WhatsApp Business
 *   WHATSAPP_VERIFY_TOKEN     — string arbitrario para verificar el webhook
 *   WHATSAPP_APP_SECRET       — app secret, para validar la firma X-Hub-Signature-256
 *
 * NOTA multi-tenant: esta implementación usa UN número de negocio (el de las env).
 * Para que cada agente conecte su propio número se requiere Meta Embedded Signup
 * (estatus de Tech Provider) y guardar token+phone_number_id por usuario.
 */
import crypto from 'crypto';

const GRAPH_VERSION = 'v21.0';

export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

/** Normaliza un teléfono a dígitos E.164 sin '+'. Asume México (52) si trae 10 dígitos. */
export function normalizePhone(raw: string): string {
  let d = (raw ?? '').replace(/\D/g, '');
  if (d.length === 10) d = '52' + d;
  // México: a veces el "1" después del 52 (52 1 ...) — la Cloud API acepta sin el 1.
  if (d.startsWith('521') && d.length === 13) d = '52' + d.slice(3);
  return d;
}

/** Compara dos teléfonos por sus últimos 10 dígitos (tolerante a formato/prefijos). */
export function phonesMatch(a: string, b: string): boolean {
  const na = (a ?? '').replace(/\D/g, '').slice(-10);
  const nb = (b ?? '').replace(/\D/g, '').slice(-10);
  return na.length === 10 && na === nb;
}

interface SendResult { ok: boolean; messageId?: string; error?: string }

/** Envía un mensaje de texto libre (válido dentro de la ventana de 24h). */
export async function sendWhatsAppText(to: string, body: string): Promise<SendResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) return { ok: false, error: 'WhatsApp no está configurado' };

  const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: normalizePhone(to),
      type: 'text',
      text: { preview_url: false, body },
    }),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: json?.error?.message ?? `Error ${res.status}` };
  }
  return { ok: true, messageId: json?.messages?.[0]?.id };
}

/**
 * Envía una plantilla pre-aprobada (necesaria para iniciar conversación fuera de 24h).
 * `components` opcional para variables ({{1}}, etc).
 */
export async function sendWhatsAppTemplate(
  to: string,
  templateName: string,
  languageCode = 'es_MX',
  components?: unknown[],
): Promise<SendResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) return { ok: false, error: 'WhatsApp no está configurado' };

  const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: normalizePhone(to),
      type: 'template',
      template: { name: templateName, language: { code: languageCode }, ...(components ? { components } : {}) },
    }),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: json?.error?.message ?? `Error ${res.status}` };
  return { ok: true, messageId: json?.messages?.[0]?.id };
}

/** Valida la firma HMAC del webhook (X-Hub-Signature-256). */
export function verifyWebhookSignature(rawBody: Buffer, signature: string | undefined): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return process.env.NODE_ENV !== 'production'; // solo dev acepta webhooks sin firmar
  if (!signature) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}
