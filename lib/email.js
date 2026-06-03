import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM = process.env.EMAIL_FROM ?? 'ValorAI <valoraimx@gmail.com>';

export async function sendWelcomeEmail(email) {
  const { data, error } = await resend.emails.send({
    from: FROM,
    to: email,
    subject: 'Bienvenido a ValorAI — Tu acceso está en camino',
    html: welcomeHtml(email),
  });

  if (error) throw new Error(error.message);
  return data;
}

export async function sendAdminNotification(email) {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) return;

  await resend.emails.send({
    from: FROM,
    to: adminEmail,
    subject: `[ValorAI] Nuevo signup: ${email}`,
    html: `<p>Nuevo registro en la lista de espera:</p><p><strong>${email}</strong></p>`,
  });
}

function welcomeHtml(email) {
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
