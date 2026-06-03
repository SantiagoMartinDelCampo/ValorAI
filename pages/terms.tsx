/**
 * /terms — Términos y Condiciones de Uso
 */
import Link from 'next/link';
import Logo from '@/components/ui/Logo';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-soft">
      <nav className="border-b border-line bg-white/80 dark:bg-[#161D1A] backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="text-ink"><Logo height={22} /></Link>
          <Link href="/auth/login" className="text-sm text-muted hover:text-ink transition-colors">Entrar →</Link>
        </div>
      </nav>

      <div className="max-w-3xl mx-auto px-6 py-16">
        <h1 className="text-3xl font-bold text-ink mb-2">Términos y Condiciones</h1>
        <p className="text-muted text-sm mb-10">Última actualización: junio de 2026</p>

        <Section title="1. Aceptación de los términos">
          <p>
            Al crear una cuenta o utilizar ValorAI, usted acepta estos Términos y Condiciones en su totalidad.
            Si no está de acuerdo, no utilice el servicio. El uso continuado de la plataforma constituye
            aceptación de cualquier modificación publicada.
          </p>
        </Section>

        <Section title="2. Descripción del servicio">
          <p>
            ValorAI es una plataforma SaaS de valuación inmobiliaria asistida por inteligencia artificial,
            dirigida a agentes y profesionales del sector inmobiliario en México. El servicio incluye:
          </p>
          <ul>
            <li>Generación de estimaciones de precio de venta y renta mediante IA.</li>
            <li>Gestión de contactos y leads inmobiliarios (CRM).</li>
            <li>Generación automática de descripciones de propiedades.</li>
          </ul>
        </Section>

        <Section title="3. Naturaleza de las valuaciones">
          <p>
            <strong>Las valuaciones generadas por ValorAI son estimaciones orientativas</strong> basadas en
            modelos de inteligencia artificial y datos de mercado disponibles. No constituyen avalúos
            certificados, peritajes oficiales ni opiniones de valor con validez legal o fiscal.
          </p>
          <p>
            ValorAI no garantiza la exactitud, completitud o idoneidad de las estimaciones para ningún
            propósito específico. El usuario asume toda responsabilidad por las decisiones tomadas con
            base en la información proporcionada por la plataforma.
          </p>
        </Section>

        <Section title="4. Registro y seguridad de la cuenta">
          <p>
            Usted es responsable de mantener la confidencialidad de sus credenciales de acceso y de todas
            las actividades realizadas bajo su cuenta. Notifíquenos de inmediato ante cualquier uso no
            autorizado en <strong>hola.valorai@gmail.com</strong>.
          </p>
          <p>
            Está prohibido compartir credenciales de acceso entre múltiples personas, salvo en los planes
            que incluyan múltiples usuarios (Plan Agencia).
          </p>
        </Section>

        <Section title="5. Planes, pagos y cancelación">
          <p>
            <strong>Trial:</strong> acceso gratuito por 14 días con funcionalidades limitadas. No requiere
            tarjeta de crédito.
          </p>
          <p>
            <strong>Planes de pago:</strong> se facturan mensualmente. El cargo se realiza al inicio de
            cada período. Los precios son en MXN e incluyen IVA.
          </p>
          <p>
            <strong>Cancelación:</strong> puede cancelar su suscripción en cualquier momento desde
            Configuración → Suscripción. El acceso al plan pagado continuará hasta el final del período
            facturado. No se realizan reembolsos por períodos parciales.
          </p>
          <p>
            Nos reservamos el derecho de modificar precios con 30 días de aviso previo por correo electrónico.
          </p>
        </Section>

        <Section title="6. Uso aceptable">
          <p>Está prohibido utilizar ValorAI para:</p>
          <ul>
            <li>Actividades ilegales o fraudulentas.</li>
            <li>Ingresar información falsa, engañosa o de terceros sin autorización.</li>
            <li>Intentar acceder a datos de otros usuarios.</li>
            <li>Realizar scraping, ingeniería inversa o uso automatizado masivo de la API sin autorización.</li>
            <li>Revender o sublicenciar el servicio a terceros.</li>
          </ul>
          <p>
            El incumplimiento puede resultar en la suspensión inmediata de la cuenta sin derecho a reembolso.
          </p>
        </Section>

        <Section title="7. Propiedad intelectual">
          <p>
            Todo el contenido, diseño, código y marca de ValorAI son propiedad exclusiva de ValorAI y están
            protegidos por las leyes de derechos de autor mexicanas e internacionales. Queda prohibida su
            reproducción, distribución o uso comercial sin autorización expresa.
          </p>
          <p>
            Las descripciones e informes generados por la IA a partir de los datos del usuario son propiedad
            del usuario para su uso dentro de su actividad profesional.
          </p>
        </Section>

        <Section title="8. Limitación de responsabilidad">
          <p>
            En la máxima medida permitida por la ley, ValorAI no será responsable por daños indirectos,
            incidentales, especiales o consecuentes derivados del uso o imposibilidad de uso del servicio.
            La responsabilidad total de ValorAI no excederá el monto pagado por el usuario en los últimos
            3 meses de servicio.
          </p>
        </Section>

        <Section title="9. Modificaciones al servicio">
          <p>
            Nos reservamos el derecho de modificar, suspender o discontinuar cualquier parte del servicio
            con aviso previo de 15 días, salvo en casos de fuerza mayor o emergencias de seguridad.
          </p>
        </Section>

        <Section title="10. Ley aplicable">
          <p>
            Estos términos se rigen por las leyes de los Estados Unidos Mexicanos. Cualquier disputa se
            resolverá ante los tribunales competentes de la Ciudad de México, renunciando expresamente a
            cualquier otro fuero que pudiera corresponder.
          </p>
        </Section>

        <Section title="11. Contacto">
          <p>
            Para cualquier consulta sobre estos términos: <strong>hola.valorai@gmail.com</strong>
          </p>
        </Section>

        <div className="mt-12 pt-8 border-t border-line">
          <p className="text-muted text-xs text-center">
            ValorAI · hola.valorai@gmail.com ·{' '}
            <Link href="/privacy" className="text-green hover:underline">Aviso de Privacidad</Link>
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
