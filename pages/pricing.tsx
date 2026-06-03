/**
 * /pricing
 * Página pública de precios — planes y CTAs de suscripción.
 */
import { useState } from 'react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import Logo from '@/components/ui/Logo';
import { PLANS } from '@/lib/stripe';
import { cn } from '@/lib/utils';
import { ChevronDown } from 'lucide-react';

// ─── Íconos de check/x simples ───────────────────────────────────────────────
const Check = () => (
  <svg className="w-4 h-4 text-green flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
);

// ─── FAQ data ─────────────────────────────────────────────────────────────────
const FAQ_ITEMS = [
  {
    q: '¿Necesito tarjeta de crédito para el Trial?',
    a: 'No. El Trial es completamente gratis durante 14 días, sin necesidad de tarjeta.',
  },
  {
    q: '¿Puedo cambiar de plan en cualquier momento?',
    a: 'Sí. Puedes hacer upgrade o downgrade desde la sección de Configuración. Los cambios se aplican de inmediato.',
  },
  {
    q: '¿Cómo se procesan los pagos?',
    a: 'Usamos Stripe, el procesador de pagos más seguro del mundo. Aceptamos tarjetas Visa, Mastercard y AMEX.',
  },
  {
    q: '¿Puedo cancelar cuando quiera?',
    a: 'Sí, sin penalización. Tu suscripción seguirá activa hasta el final del período facturado.',
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-card border border-line rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-soft transition-colors"
      >
        <span className="font-semibold text-ink text-sm pr-4">{q}</span>
        <ChevronDown
          className={cn(
            'w-4 h-4 text-muted flex-shrink-0 transition-transform duration-200',
            open && 'rotate-180'
          )}
        />
      </button>
      <div
        className={cn(
          'overflow-hidden transition-all duration-200',
          open ? 'max-h-48' : 'max-h-0'
        )}
      >
        <p className="text-muted text-sm px-5 pb-4 leading-relaxed">{a}</p>
      </div>
    </div>
  );
}

export default function PricingPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState('');

  const canceled = router.query.canceled === '1';

  async function handleSelectPlan(priceId: string | null, planKey: string) {
    if (!priceId) return; // Trial — no hay checkout

    if (!session) {
      // No autenticado → al signup
      router.push(`/auth/signup?plan=${planKey}`);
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

      if (!res.ok) {
        throw new Error(data.error ?? 'Error al procesar pago');
      }

      // Redirigir a Stripe Checkout
      window.location.href = data.url;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error desconocido';
      setError(msg);
      setLoading(null);
    }
  }

  const currentPlan = (session?.user as any)?.plan ?? null;

  return (
    <div className="min-h-screen bg-soft">

      {/* ── Nav ────────────────────────────────────────────────────────────── */}
      <nav className="border-b border-line bg-white/80 dark:bg-[#161D1A] backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between flex-wrap">
          <Link href="/" className="text-ink">
            <Logo height={22} />
          </Link>
          <div className="flex items-center gap-4">
            {session ? (
              <Link
                href="/dashboard"
                className="text-sm font-medium text-ink hover:text-green transition-colors"
              >
                Mi cuenta →
              </Link>
            ) : (
              <>
                <Link href="/auth/login" className="text-sm text-muted hover:text-ink transition-colors">
                  Iniciar sesión
                </Link>
                <Link
                  href="/auth/signup"
                  className="text-sm font-medium bg-green text-white px-4 py-1.5 rounded-full hover:bg-green-deep transition-colors"
                >
                  Empezar gratis
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* ── Hero ───────────────────────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-12 text-center">
        <h1 className="text-4xl font-extrabold text-ink tracking-tight mb-4">
          Elige tu plan
        </h1>
        <p className="text-muted text-lg max-w-xl mx-auto">
          Empieza gratis con el Trial. Sin tarjeta de crédito. Cancela cuando quieras.
        </p>
        {canceled && (
          <div className="mt-4 inline-flex items-center gap-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 px-4 py-2 rounded-full">
            Pago cancelado — puedes seleccionar un plan cuando quieras.
          </div>
        )}
        {error && (
          <div className="mt-4 inline-flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-2 rounded-full">
            {error}
          </div>
        )}
      </div>

      {/* ── Cards de planes ────────────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-24">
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
                {/* Badge recomendado */}
                {isHighlight && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="bg-green text-white text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">
                      Más popular
                    </span>
                  </div>
                )}

                {/* Header del plan */}
                <div className="mb-5">
                  <h2 className="text-lg font-bold text-ink">{plan.name}</h2>
                  <div className="mt-2 flex items-baseline gap-1">
                    {plan.priceMXN === 0 ? (
                      <span className="text-3xl font-extrabold text-ink">Gratis</span>
                    ) : (
                      <>
                        <span className="text-3xl font-extrabold text-ink">
                          ${plan.priceMXN.toLocaleString('es-MX')}
                        </span>
                        <span className="text-muted text-sm">MXN/mes</span>
                      </>
                    )}
                  </div>
                  {plan.key === 'trial' && (
                    <p className="text-xs text-muted mt-1">14 días de acceso</p>
                  )}
                </div>

                {/* Features */}
                <ul className="flex flex-col gap-2.5 flex-1 mb-6">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-ink">
                      <Check />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                {isCurrent ? (
                  <div className="w-full text-center text-sm font-medium text-green-deep bg-green-soft border border-green-line rounded-full py-2.5">
                    Plan actual ✓
                  </div>
                ) : plan.priceId ? (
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
                    {loading === plan.key ? 'Redirigiendo…' : 'Comenzar ahora'}
                  </button>
                ) : (
                  // Trial
                  <Link
                    href="/auth/signup"
                    className="w-full text-center py-2.5 rounded-full text-sm font-semibold bg-soft text-ink border border-line hover:border-muted hover:bg-card transition-colors"
                  >
                    Comenzar ahora
                  </Link>
                )}
              </div>
            );
          })}
        </div>

        {/* ── Tabla comparativa ─────────────────────────────────────────────── */}
        <div className="mt-16">
          <h2 className="text-xl font-bold text-ink text-center mb-8">Comparativa de planes</h2>
          <div className="bg-card border border-line rounded-2xl overflow-x-auto">
            <table className="w-full text-sm min-w-[600px]">
              <thead>
                <tr className="border-b border-line bg-soft">
                  <th className="text-left px-5 py-3 font-semibold text-ink">Característica</th>
                  {PLANS.map(p => (
                    <th key={p.key} className="text-center px-4 py-3 font-semibold text-ink">
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[
                  { label: 'Valuaciones/mes', values: ['3 total', '10', '25', '80'] },
                  { label: 'Descripciones IA/mes', values: ['3 total', '5', '20', '60'] },
                  { label: 'Leads en CRM', values: ['—', '30', 'Ilimitados', 'Ilimitados'] },
                  { label: 'Google Places', values: ['✓', '✓', '✓', '✓'] },
                  { label: 'Fotos con IA Vision', values: ['✓', '✓', '✓', '✓'] },
                  { label: 'Soporte', values: ['—', 'Email', 'Prioritario', 'Prioritario + onboarding'] },
                  { label: 'Usuarios del equipo', values: ['1', '1', '1', 'Hasta 5'] },
                ].map((row, i) => (
                  <tr key={i} className="hover:bg-soft/50 transition-colors">
                    <td className="px-5 py-3 text-ink font-medium">{row.label}</td>
                    {row.values.map((v, j) => (
                      <td key={j} className="px-4 py-3 text-center text-muted">{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── FAQ Accordion ─────────────────────────────────────────────────── */}
        <div className="mt-16 max-w-2xl mx-auto">
          <h2 className="text-xl font-bold text-ink text-center mb-8">Preguntas frecuentes</h2>
          <div className="flex flex-col gap-3">
            {FAQ_ITEMS.map((item, i) => (
              <FaqItem key={i} q={item.q} a={item.a} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
