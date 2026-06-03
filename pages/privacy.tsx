/**
 * /privacy — Aviso de Privacidad
 * Cumple con la Ley Federal de Protección de Datos Personales (LFPDPPP)
 */
import Link from 'next/link';
import Logo from '@/components/ui/Logo';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-soft">
      <nav className="border-b border-line bg-white/80 dark:bg-[#161D1A] backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="text-ink"><Logo height={22} /></Link>
          <Link href="/auth/login" className="text-sm text-muted hover:text-ink transition-colors">Entrar →</Link>
        </div>
      </nav>

      <div className="max-w-3xl mx-auto px-6 py-16 prose prose-sm dark:prose-invert">
        <h1 className="text-3xl font-bold text-ink mb-2">Aviso de Privacidad</h1>
        <p className="text-muted text-sm mb-10">Última actualización: junio de 2026</p>

        <Section title="1. Responsable del tratamiento">
          <p>
            ValorAI (en adelante "ValorAI", "nosotros" o "el Responsable") es responsable del tratamiento
            de sus datos personales. Para cualquier consulta relacionada con este aviso puede contactarnos en:
            <strong> hola.valorai@gmail.com</strong>
          </p>
        </Section>

        <Section title="2. Datos personales que recabamos">
          <p>Recabamos los siguientes datos personales cuando usted se registra y utiliza nuestros servicios:</p>
          <ul>
            <li><strong>Datos de identificación:</strong> nombre, correo electrónico.</li>
            <li><strong>Datos de uso:</strong> valuaciones realizadas, propiedades ingresadas, actividad dentro de la plataforma.</li>
            <li><strong>Datos de pago:</strong> procesados directamente por Stripe. ValorAI no almacena datos de tarjetas de crédito o débito.</li>
            <li><strong>Datos técnicos:</strong> dirección IP, tipo de navegador, sistema operativo (para seguridad y análisis).</li>
          </ul>
          <p>No recabamos datos sensibles (salud, origen racial, religión, opiniones políticas, etc.).</p>
        </Section>

        <Section title="3. Finalidades del tratamiento">
          <p>Sus datos se utilizan para:</p>
          <ul>
            <li>Crear y administrar su cuenta de usuario.</li>
            <li>Proveer el servicio de valuación inmobiliaria con inteligencia artificial.</li>
            <li>Procesar pagos de suscripción.</li>
            <li>Enviar comunicaciones relacionadas con el servicio (actualizaciones, alertas de cuenta).</li>
            <li>Mejorar la plataforma mediante análisis de uso.</li>
            <li>Cumplir con obligaciones legales y fiscales.</li>
          </ul>
          <p>
            <strong>Finalidades secundarias:</strong> envío de contenido informativo sobre el sector inmobiliario.
            Puede oponerse a estas finalidades secundarias enviando un correo a hola.valorai@gmail.com.
          </p>
        </Section>

        <Section title="4. Transferencia de datos">
          <p>
            Sus datos pueden ser transferidos a los siguientes proveedores tecnológicos, únicamente para la
            prestación del servicio y bajo estrictas medidas de confidencialidad:
          </p>
          <ul>
            <li><strong>Supabase Inc.</strong> — almacenamiento de base de datos (servidores en EE.UU.).</li>
            <li><strong>Vercel Inc.</strong> — alojamiento de la aplicación.</li>
            <li><strong>Google LLC</strong> — inteligencia artificial (Gemini API) y autocompletado de direcciones (Places API).</li>
            <li><strong>Stripe Inc.</strong> — procesamiento de pagos.</li>
          </ul>
          <p>No vendemos, cedemos ni compartimos sus datos personales con terceros con fines comerciales propios.</p>
        </Section>

        <Section title="5. Derechos ARCO">
          <p>
            Usted tiene derecho a Acceder, Rectificar, Cancelar u Oponerse (derechos ARCO) al tratamiento de
            sus datos personales, conforme a la Ley Federal de Protección de Datos Personales en Posesión de
            los Particulares (LFPDPPP).
          </p>
          <p>
            Para ejercer sus derechos ARCO, envíe una solicitud a <strong>hola.valorai@gmail.com</strong> indicando:
            nombre completo, correo registrado, descripción del derecho que desea ejercer, y copia de identificación oficial.
            Responderemos en un plazo máximo de 20 días hábiles.
          </p>
        </Section>

        <Section title="6. Cookies">
          <p>
            Utilizamos cookies estrictamente necesarias para el funcionamiento de la sesión (next-auth.session-token).
            No utilizamos cookies de seguimiento o publicidad de terceros.
          </p>
        </Section>

        <Section title="7. Cambios a este aviso">
          <p>
            Nos reservamos el derecho de actualizar este Aviso de Privacidad. Cualquier cambio relevante
            será notificado por correo electrónico con al menos 15 días de anticipación. La versión vigente
            estará siempre disponible en esta página.
          </p>
        </Section>

        <div className="mt-12 pt-8 border-t border-line">
          <p className="text-muted text-xs text-center">
            ValorAI · hola.valorai@gmail.com ·{' '}
            <Link href="/terms" className="text-green hover:underline">Términos y Condiciones</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h2 className="text-lg font-semibold text-ink mb-3">{title}</h2>
      <div className="text-ink/80 text-sm leading-relaxed space-y-2">{children}</div>
    </div>
  );
}
