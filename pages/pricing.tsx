import { useState } from 'react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import Logo from '@/components/ui/Logo';
import LanguageToggle from '@/components/ui/LanguageToggle';
import { PLANS } from '@/lib/stripe';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { ChevronDown, CheckCircle2, ArrowRight } from 'lucide-react';

const CHECK = (
  <svg className="w-4 h-4 text-green flex-shrink-0" fill="none" viewBox="0 0 16 16" stroke="currentColor" strokeWidth={2.2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l3.5 3.5L13 4.5" />
  </svg>
);
const DASH_CELL = <span className="text-zinc-300 dark:text-zinc-600 text-lg">—</span>;
const CHECK_CELL = <CheckCircle2 className="w-4 h-4 text-green mx-auto" />;

const FAQ_ITEMS = [
  { q: '¿Necesito tarjeta para el Trial?', a: 'No. El Trial es 100% gratis durante 14 días, sin tarjeta de crédito.' },
  { q: '¿Puedo cambiar de plan en cualquier momento?', a: 'Sí. Upgrade o downgrade desde Configuración. Los cambios aplican de inmediato.' },
  { q: '¿Cómo se procesan los pagos?', a: 'Usamos Stripe, el procesador más seguro del mundo. Aceptamos Visa, Mastercard y AMEX.' },
  { q: '¿Puedo cancelar cuando quiera?', a: 'Sí, sin penalización. Tu suscripción sigue activa hasta el final del período facturado.' },
  { q: '¿Las valuaciones de renta están incluidas?', a: 'Sí, desde el plan Starter. El Trial solo incluye valuaciones de venta.' },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-card border border-line rounded-xl overflow-hidden">
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-soft transition-colors">
        <span className="font-semibold text-ink text-sm pr-4">{t(q)}</span>
        <ChevronDown className={cn('w-4 h-4 text-muted flex-shrink-0 transition-transform duration-200', open && 'rotate-180')} />
      </button>
      <div className={cn('overflow-hidden transition-all duration-200', open ? 'max-h-48' : 'max-h-0')}>
        <p className="text-muted text-sm px-5 pb-4 leading-relaxed">{t(a)}</p>
      </div>
    </div>
  );
}

const TABLE_ROWS: { label: string; values: (string | React.ReactNode)[] }[] = [
  { label: 'Valuaciones (venta o renta) / mes',    values: ['3 total', '10', '25', '80'] },
  { label: 'Valuación predictiva (6/12 meses)',    values: [DASH_CELL, '5/mes', '40/mes', '80/mes'] },
  { label: 'Valuación por foto con IA',            values: [DASH_CELL, '5/mes', '40/mes', '80/mes'] },
  { label: 'Descripciones IA / mes',               values: ['3 total', '8', '20', '60'] },
  { label: 'Publicar en Facebook e Instagram / mes', values: [DASH_CELL, '10', '60', '200'] },
  { label: 'Reporte PDF profesional',              values: [DASH_CELL, '5/mes', '20/mes', '50/mes'] },
  { label: 'CRM de leads',                         values: [DASH_CELL, '30 leads', '200 leads', '500 leads'] },
  { label: 'Lead scoring automático',              values: [DASH_CELL, '10/mes', '40/mes', '100/mes'] },
  { label: 'WhatsApp manual desde el CRM',         values: [DASH_CELL, '100/mes', '500/mes', '2,000/mes'] },
  { label: 'Follow-up automático',                 values: [DASH_CELL, 'Próximamente', 'Próximamente', 'Próximamente'] },
  { label: 'Matching lead ↔ propiedad',            values: [DASH_CELL, DASH_CELL, CHECK_CELL, CHECK_CELL] },
  { label: 'Análisis de mercado por zona',         values: [DASH_CELL, '10/mes', '50/mes', '100/mes'] },
  { label: 'OCR de documentos / mes',              values: ['2 total', '20', '60', '150'] },
  { label: 'Bot WhatsApp 24/7',                    values: [DASH_CELL, DASH_CELL, 'Próximamente', 'Próximamente'] },
  { label: 'Google Places integrado',              values: [DASH_CELL, DASH_CELL, CHECK_CELL, CHECK_CELL] },
  { label: 'Asistente de negociación',             values: [DASH_CELL, DASH_CELL, DASH_CELL, CHECK_CELL] },
  { label: 'Usuarios del equipo',                  values: ['1', '1', '1', 'Hasta 4'] },
  { label: 'Soporte',                              values: [DASH_CELL, 'Email', 'Prioritario', 'Dedicado'] },
];

export default function PricingPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const { data: session } = useSession();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState('');

  const isWelcome = router.query.welcome === '1';
  const canceled = router.query.canceled === '1';
  const currentPlan = (session?.user as any)?.plan ?? null;

  async function handleSelectPlan(priceId: string | null, planKey: string) {
    // Trial o sin priceId → entrar directo al dashboard
    if (!priceId) {
      router.push('/dashboard');
      return;
    }

    // Plan de pago sin sesión → signup primero
    if (!session) {
      router.push(`/auth/signup`);
      return;
    }

    setError('');
    setLoading(planKey);

    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priceId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? t('Error al procesar pago'));
      window.location.href = data.url;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('Error desconocido'));
      setLoading(null);
    }
  }

  return (
    <div className="min-h-screen bg-soft">

      {/* Nav */}
      <nav className="border-b border-line bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link href={session ? '/dashboard' : '/'} className="text-ink">
            <Logo height={22} />
          </Link>
          <div className="flex items-center gap-4">
            <LanguageToggle />
            {session ? (
              <Link href="/dashboard" className="text-sm font-medium text-ink hover:text-green transition-colors flex items-center gap-1.5">
                {t('Ir al dashboard')} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <>
                <Link href="/auth/login" className="text-sm text-muted hover:text-ink transition-colors">{t('Iniciar sesión')}</Link>
                <Link href="/auth/signup" className="text-sm font-medium bg-green text-white px-4 py-1.5 rounded-full hover:bg-green-deep transition-colors">
                  {t('Empezar gratis')}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Header */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-12 text-center">
        {isWelcome ? (
          <>
            <div className="inline-flex items-center gap-2 bg-green-soft border border-green-line text-green-deep text-sm font-semibold px-4 py-2 rounded-full mb-6">
              <CheckCircle2 className="w-4 h-4" />
              {t('¡Cuenta creada exitosamente!')}
            </div>
            <h1 className="text-4xl font-extrabold text-ink tracking-tight mb-4">
              {t('Elige cómo quieres empezar')}
            </h1>
            <p className="text-muted text-lg max-w-xl mx-auto">
              {t('Empieza gratis con el Trial 14 días, o activa tu plan ahora para acceder a todas las herramientas de IA desde el primer momento.')}
            </p>
          </>
        ) : (
          <>
            <h1 className="text-4xl font-extrabold text-ink tracking-tight mb-4">{t('Elige tu plan')}</h1>
            <p className="text-muted text-lg max-w-xl mx-auto">{t('Sin tarjeta de crédito en el Trial. Cancela cuando quieras.')}</p>
          </>
        )}

        {canceled && (
          <div className="mt-4 inline-flex items-center gap-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 px-4 py-2 rounded-full">
            {t('Pago cancelado — puedes seleccionar un plan cuando quieras.')}
          </div>
        )}
        {error && (
          <div className="mt-4 inline-flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-2 rounded-full">
            {error}
          </div>
        )}
      </div>

      {/* Plan cards */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PLANS.map((plan) => {
            const isCurrent = currentPlan === plan.key;
            const isHighlight = plan.highlight;

            return (
              <div
                key={plan.key}
                className={cn(
                  'relative flex flex-col rounded-2xl border bg-card p-6 transition-shadow',
                  isHighlight
                    ? 'border-green shadow-lg shadow-green/10 ring-1 ring-green/30'
                    : 'border-line shadow-sm hover:shadow-md'
                )}
              >
                {isHighlight && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="bg-green text-white text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">{t('Más popular')}</span>
                  </div>
                )}

                <div className="mb-5">
                  <h2 className="text-lg font-bold text-ink">{t(plan.name)}</h2>
                  <div className="mt-2 flex items-baseline gap-1">
                    {plan.priceMXN === 0 ? (
                      <span className="text-3xl font-extrabold text-ink">{t('Gratis')}</span>
                    ) : (
                      <>
                        <span className="text-3xl font-extrabold text-ink">${plan.priceMXN.toLocaleString('es-MX')}</span>
                        <span className="text-muted text-sm">{t('MXN/mes')}</span>
                      </>
                    )}
                  </div>
                  {plan.key === 'trial' && <p className="text-xs text-muted mt-1">{t('14 días · sin tarjeta')}</p>}
                </div>

                <ul className="flex flex-col gap-2.5 flex-1 mb-6">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-ink">
                      {CHECK}
                      <span>{t(f)}</span>
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <div className="w-full text-center text-sm font-medium text-green-deep bg-green-soft border border-green-line rounded-full py-2.5">
                    {t('Plan actual ✓')}
                  </div>
                ) : (
                  <button
                    onClick={() => handleSelectPlan(plan.priceId, plan.key)}
                    disabled={loading !== null}
                    className={cn(
                      'w-full py-2.5 rounded-full text-sm font-semibold transition-colors',
                      isHighlight
                        ? 'bg-green text-white hover:bg-green-deep disabled:opacity-60'
                        : 'bg-soft text-ink border border-line hover:border-muted hover:bg-card disabled:opacity-60'
                    )}
                  >
                    {loading === plan.key
                      ? t('Redirigiendo…')
                      : plan.key === 'trial'
                        ? isWelcome ? t('Entrar con Trial gratuito') : t('Empezar gratis')
                        : t('Comenzar ahora')}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Comparison table */}
        <div className="mt-16">
          <h2 className="text-2xl font-bold text-ink text-center mb-2 tracking-tight">{t('Comparativa completa')}</h2>
          <p className="text-muted text-center text-sm mb-8">{t('Todo lo que incluye cada plan, sin letra pequeña.')}</p>
          <div className="bg-card border border-line rounded-2xl overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="border-b-2 border-line bg-soft">
                  <th className="text-left px-5 py-3.5 font-semibold text-ink w-[40%]">{t('Función')}</th>
                  {PLANS.map((p, i) => (
                    <th
                      key={p.key}
                      className={cn('text-center px-4 py-3.5 font-bold text-sm', p.highlight ? 'text-green-deep bg-green-soft' : 'text-ink')}
                    >
                      {t(p.name)}
                      {p.highlight && <div className="text-[10px] font-medium text-green mt-0.5">{t('★ Recomendado')}</div>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TABLE_ROWS.map((row, i) => (
                  <tr key={i} className={cn('border-t border-line transition-colors hover:bg-soft/50', i % 2 === 0 ? 'bg-card' : 'bg-soft/30')}>
                    <td className="px-5 py-3 text-ink">{t(row.label)}</td>
                    {row.values.map((v, j) => (
                      <td
                        key={j}
                        className={cn('px-4 py-3 text-center', PLANS[j]?.highlight ? 'bg-green-soft/40' : '')}
                      >
                        {typeof v === 'string' ? (
                          <span className="text-ink font-medium">{t(v)}</span>
                        ) : v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* FAQ */}
        <div className="mt-16 max-w-2xl mx-auto">
          <h2 className="text-2xl font-bold text-ink text-center mb-2 tracking-tight">{t('Preguntas frecuentes')}</h2>
          <p className="text-muted text-center text-sm mb-8">{t('Todo lo que necesitas saber antes de empezar.')}</p>
          <div className="flex flex-col gap-3">
            {FAQ_ITEMS.map((item, i) => (
              <FaqItem key={i} q={item.q} a={item.a} />
            ))}
          </div>
        </div>

        {/* Bottom CTA */}
        {!session && (
          <div className="mt-16 text-center bg-card border border-line rounded-2xl p-10">
            <h3 className="text-2xl font-bold text-ink tracking-tight mb-3">{t('¿Listo para empezar?')}</h3>
            <p className="text-muted mb-6">{t('14 días gratis, sin tarjeta de crédito. Cancela cuando quieras.')}</p>
            <Link href="/auth/signup" className="inline-flex items-center gap-2 bg-green text-white font-semibold px-8 py-3 rounded-full hover:bg-green-deep transition-colors text-sm">
              {t('Crear cuenta gratis')} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
