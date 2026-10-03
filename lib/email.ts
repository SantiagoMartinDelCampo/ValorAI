import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

interface FirstValuationParams {
  userName: string | null;
  address: string;
  city: string;
  price: number;
  valuationId: string;
}

interface FollowUpParams {
  subject: string;
  body: string;
  agentName?: string | null;
  /** Correo del agente: las respuestas del cliente llegan directo a él. */
  replyTo?: string | null;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 'ValorAI <a@b.com>' + 'Ana' → 'Ana vía ValorAI <a@b.com>' (el dominio remitente sigue siendo el verificado). */
export function senderWithName(from: string, name?: string | null): string {
  const address = from.match(/<([^>]+)>/)?.[1] ?? from;
  const clean = name?.replace(/[<>",\n\r]/g, '').trim();
  return clean ? `${clean} vía ValorAI <${address}>` : from;
}

const FROM = process.env.EMAIL_FROM ?? 'ValorAI <valoraimx@gmail.com>';

export async function sendWelcomeEmail(email: string) {
  const { data, error } = await resend.emails.send({
    from: FROM,
    to: email,
    subject: 'Bienvenido a ValorAI — Tu acceso está en camino',
    html: welcomeHtml(email),
  });

  if (error) throw new Error(error.message);
  return data;
}

export async function sendAdminNotification(email: string) {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) return;

  await resend.emails.send({
    from: FROM,
    to: adminEmail,
    subject: `[ValorAI] Nuevo signup: ${email}`,
    html: `<p>Nuevo registro en la lista de espera:</p><p><strong>${email}</strong></p>`,
  });
}

/**
 * Envía el email de "Primera valuación completada" al usuario.
 *
 * @param {string} email - Correo del destinatario
 * @param {object} params
 * @param {string} params.userName   - Nombre del usuario (puede ser null)
 * @param {string} params.address    - Dirección de la propiedad valuada
 * @param {string} params.city       - Ciudad
 * @param {number} params.price      - Precio estimado en MXN
 * @param {string} params.valuationId - UUID de la valuación
 */
export async function sendFirstValuationEmail(email: string, { userName, address, city, price, valuationId }: FirstValuationParams) {
  const { data, error } = await resend.emails.send({
    from: FROM,
    to: email,
    subject: '¡Tu primera valuación con IA está lista! — ValorAI',
    html: firstValuationHtml({ userName, address, city, price, valuationId }),
  });

  if (error) throw new Error(error.message);
  return data;
}

export async function sendFollowUpEmail(email: string, { subject, body, agentName, replyTo }: FollowUpParams) {
  const { data, error } = await resend.emails.send({
    from: senderWithName(FROM, agentName),
    to: email,
    subject,
    html: followUpHtml({ body, agentName }),
    ...(replyTo ? { replyTo } : {}),
  });
  if (error) throw new Error(error.message);
  return data;
}

function followUpHtml({ body, agentName }: { body: string; agentName?: string | null }) {
  const paragraphs = String(body)
    .split('\n')
    .filter(Boolean)
    .map((p) => `<p style="margin:0 0 16px;font-size:16px;color:#0A0F0D;line-height:1.6">${escapeHtml(p)}</p>`)
    .join('');
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F7F9F8;font-family:Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F7F9F8;padding:40px 0">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #E6EAE8;border-radius:16px;overflow:hidden">
        <tr><td style="padding:40px">
          ${paragraphs}
          <p style="margin:24px 0 0;font-size:13px;color:#6B7B74">${agentName ? escapeHtml(agentName) + ' · ' : ''}vía ValorAI</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export async function sendPasswordResetEmail(email: string, resetUrl: string) {
  const { data, error } = await resend.emails.send({
    from: FROM,
    to: email,
    subject: 'Restablece tu contraseña — ValorAI',
    html: resetHtml(resetUrl),
  });

  if (error) throw new Error(error.message);
  return data;
}

function resetHtml(resetUrl: string) {
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F7F9F8;font-family:Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F7F9F8;padding:40px 0">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #E6EAE8;border-radius:16px;overflow:hidden">
        <tr>
          <td style="background:#fff;padding:32px 40px 0;border-bottom:1px solid #E6EAE8">
            <p style="margin:0;font-size:22px;font-weight:700;color:#0A0F0D;letter-spacing:-0.02em">ValorAI</p>
          </td>
        </tr>
        <tr>
          <td style="padding:40px">
            <h1 style="margin:0 0 16px;font-size:26px;font-weight:700;color:#0A0F0D;letter-spacing:-0.02em">
              Restablece tu contraseña
            </h1>
            <p style="margin:0 0 24px;font-size:16px;color:#6B7B74;line-height:1.6">
              Recibimos una solicitud para restablecer la contraseña de tu cuenta. Haz clic en el botón para crear una nueva. Este enlace expira en 1 hora.
            </p>
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="background:#10B981;border-radius:999px">
                  <a href="${resetUrl}" style="display:block;padding:14px 28px;font-size:15px;font-weight:600;color:#fff;text-decoration:none">
                    Restablecer contraseña →
                  </a>
                </td>
              </tr>
            </table>
            <p style="margin:24px 0 0;font-size:13px;color:#6B7B74;line-height:1.6">
              Si no solicitaste este cambio, ignora este correo. Tu contraseña actual seguirá funcionando.
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 40px;border-top:1px solid #E6EAE8">
            <p style="margin:0;font-size:12px;color:#6B7B74">
              © 2026 ValorAI Technologies, S.A. de C.V.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function welcomeHtml(email: string) {
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F7F9F8;font-family:Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F7F9F8;padding:40px 0">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #E6EAE8;border-radius:16px;overflow:hidden">
        <!-- Header -->
        <tr>
          <td style="background:#fff;padding:32px 40px 0;border-bottom:1px solid #E6EAE8">
            <p style="margin:0;font-size:22px;font-weight:700;color:#0A0F0D;letter-spacing:-0.02em">ValorAI</p>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:40px">
            <h1 style="margin:0 0 16px;font-size:28px;font-weight:700;color:#0A0F0D;letter-spacing:-0.02em">
              Estás en la lista 🎉
            </h1>
            <p style="margin:0 0 24px;font-size:16px;color:#6B7B74;line-height:1.6">
              Hola, gracias por registrarte en ValorAI. Eres parte de los primeros agentes que automatizarán sus valuaciones con IA.
            </p>
            <p style="margin:0 0 32px;font-size:16px;color:#6B7B74;line-height:1.6">
              Te contactaremos en menos de 24 horas con tus credenciales de acceso.
            </p>
            <!-- CTA -->
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="background:#10B981;border-radius:999px">
                  <a href="https://valorai.mx" style="display:block;padding:14px 28px;font-size:15px;font-weight:600;color:#fff;text-decoration:none">
                    Conocer más →
                  </a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="padding:24px 40px;border-top:1px solid #E6EAE8">
            <p style="margin:0;font-size:12px;color:#6B7B74">
              Recibiste este correo porque te registraste en valorai.mx con ${email}.<br>
              © 2026 ValorAI Technologies, S.A. de C.V.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Template HTML: primera valuación completada.
 * Incluye dirección, precio estimado y CTA a la valuación.
 */
function firstValuationHtml({ userName, address, city, price, valuationId }: FirstValuationParams) {
  const appUrl = process.env.NEXTAUTH_URL ?? 'https://app.valorai.mx';
  const valuationUrl = `${appUrl}/valuations/${valuationId}`;
  const priceFormatted = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
  }).format(price);

  const greeting = userName ? `Hola ${userName.split(' ')[0]}` : 'Hola';

  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F7F9F8;font-family:Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F7F9F8;padding:40px 0">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #E6EAE8;border-radius:16px;overflow:hidden">
        <!-- Header -->
        <tr>
          <td style="padding:32px 40px 24px;border-bottom:1px solid #E6EAE8">
            <p style="margin:0;font-size:22px;font-weight:700;color:#0A0F0D;letter-spacing:-0.02em">ValorAI</p>
          </td>
        </tr>
        <!-- Highlight badge -->
        <tr>
          <td style="padding:32px 40px 0">
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="background:#D1FAE5;border-radius:999px;padding:6px 14px">
                  <span style="font-size:13px;font-weight:600;color:#065F46">✅ Valuación completada</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:24px 40px 32px">
            <h1 style="margin:0 0 12px;font-size:26px;font-weight:700;color:#0A0F0D;letter-spacing:-0.02em">
              ${greeting}, ¡tu primera valuación está lista!
            </h1>
            <p style="margin:0 0 24px;font-size:15px;color:#6B7B74;line-height:1.7">
              La IA de ValorAI analizó la propiedad en <strong style="color:#0A0F0D">${address}, ${city}</strong>
              y generó un precio estimado de mercado.
            </p>

            <!-- Price box -->
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px">
              <tr>
                <td style="background:#F0FDF7;border:1px solid #A7F3D0;border-radius:12px;padding:20px 24px;text-align:center">
                  <p style="margin:0 0 4px;font-size:13px;color:#6B7B74;font-weight:500">Precio estimado de mercado</p>
                  <p style="margin:0;font-size:34px;font-weight:800;color:#065F46;letter-spacing:-0.03em">${priceFormatted}</p>
                  <p style="margin:4px 0 0;font-size:12px;color:#6B7B74">MXN</p>
                </td>
              </tr>
            </table>

            <p style="margin:0 0 28px;font-size:15px;color:#6B7B74;line-height:1.7">
              Ve el reporte completo con el rango de precios, análisis de tendencia y descripción generada con IA para tu anuncio:
            </p>

            <!-- CTA -->
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="background:#10B981;border-radius:999px">
                  <a href="${valuationUrl}" style="display:block;padding:14px 28px;font-size:15px;font-weight:600;color:#fff;text-decoration:none">
                    Ver reporte completo →
                  </a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <!-- Tip box -->
        <tr>
          <td style="padding:0 40px 32px">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="background:#F7F9F8;border-radius:12px;padding:16px 20px">
                  <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#0A0F0D">💡 Siguiente paso sugerido</p>
                  <p style="margin:0;font-size:13px;color:#6B7B74;line-height:1.6">
                    Sube fotos de la propiedad y ValorAI generará automáticamente una descripción optimizada para portales inmobiliarios como Inmuebles24 y Vivanuncios.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="padding:24px 40px;border-top:1px solid #E6EAE8">
            <p style="margin:0;font-size:12px;color:#9CA3AF;line-height:1.6">
              Recibiste este correo porque completaste tu primera valuación en ValorAI.<br>
              © 2026 ValorAI Technologies, S.A. de C.V.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
