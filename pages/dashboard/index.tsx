import { GetServerSideProps } from 'next';
import { getSession, useSession } from 'next-auth/react';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import Skeleton from '@/components/ui/Skeleton';
import { formatMXN } from '@/lib/utils';
import Link from 'next/link';
import { Building2, Users, TrendingUp, ArrowLeftRight, FileSearch, Zap } from 'lucide-react';
import type { Valuation, Lead } from '@/lib/types';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Buenos días';
  if (hour < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

const ONBOARDING_STEPS = [
  {
    num: '1',
    title: 'Haz tu primera valuación',
    desc: 'Ingresa los datos de una propiedad y la IA te da el precio estimado en segundos.',
    href: '/valuations/new',
    cta: 'Valuar propiedad →',
  },
  {
    num: '2',
    title: 'Agrega tus primeros leads',
    desc: 'Registra a tus clientes potenciales y lleva el seguimiento desde el CRM.',
    href: '/crm',
    cta: 'Ir al CRM →',
  },
  {
    num: '3',
    title: 'Elige tu plan',
    desc: 'Cuando estés listo, activa un plan para seguir valuando sin límites.',
    href: '/pricing',
    cta: 'Ver planes →',
  },
];

interface DashboardStats {
  valuaciones_mes: number;
  leads_activos: number;
  valuaciones_total: number;
  valuacion_promedio: number;
}

export default function DashboardPage() {
  const { data: session } = useSession();
  const firstName = session?.user?.name?.split(' ')[0] ?? '';
  const greeting = getGreeting();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [recentValuations, setRecentValuations] = useState<Valuation[]>([]);

  useEffect(() => {
    const dismissed = localStorage.getItem('onboarding_dismissed');
    if (!dismissed) setShowOnboarding(true);
  }, []);

  useEffect(() => {
    async function fetchStats() {
      setLoadingStats(true);
      try {
        const [vRes, lRes] = await Promise.all([
          fetch('/api/valuations?limit=100'),
          fetch('/api/leads'),
        ]);
        const [vJson, lJson] = await Promise.all([vRes.json(), lRes.json()]);

        const valuations: Valuation[] = vJson.ok ? (vJson.data ?? []) : [];
        const leads: Lead[] = lJson.ok ? (lJson.data ?? []) : [];

        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const thisMonthValuations = valuations.filter(
          v => new Date(v.created_at) >= monthStart
        );

        const completed = valuations.filter(v => v.status === 'complete' && v.price_estimate);
        const avgPrice = completed.length
          ? completed.reduce((sum, v) => sum + (v.price_estimate ?? 0), 0) / completed.length
          : 0;

        setStats({
          valuaciones_mes: thisMonthValuations.length,
          leads_activos: leads.length,
          valuaciones_total: valuations.length,
          valuacion_promedio: avgPrice,
        });
        setRecentValuations(valuations.slice(0, 5));
      } catch (e) {
        console.error(e);
        setStats({ valuaciones_mes: 0, leads_activos: 0, valuaciones_total: 0, valuacion_promedio: 0 });
      } finally {
        setLoadingStats(false);
      }
    }
    fetchStats();
  }, []);

  function dismissOnboarding() {
    localStorage.setItem('onboarding_dismissed', '1');
    setShowOnboarding(false);
  }

  return (
    <AppLayout title="Dashboard">
      <div className="max-w-5xl mx-auto">
        {/* Bienvenida */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-ink tracking-tight">
            {greeting}{firstName ? `, ${firstName}` : ''} 👋
          </h2>
          <p className="text-muted text-sm mt-1">
            Aquí está el resumen de tu actividad en ValorAI.
          </p>
        </div>

        {/* Banner de onboarding */}
        {showOnboarding && (
          <div className="bg-green-soft border border-green-line rounded-2xl p-6 mb-6 relative">
            <button
              onClick={dismissOnboarding}
              className="absolute top-4 right-4 text-muted hover:text-ink text-lg leading-none"
              aria-label="Cerrar"
            >
              ×
            </button>
            <p className="text-sm font-semibold text-green-deep mb-4">
              ¡Bienvenido a ValorAI! Empieza con estos 3 pasos:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {ONBOARDING_STEPS.map((step) => (
                <Link
                  key={step.num}
                  href={step.href}
                  className="bg-card border border-green-line rounded-xl p-4 hover:border-green/50 hover:shadow-sm transition-all group"
                >
                  <div className="w-7 h-7 rounded-full bg-green text-white text-xs font-bold flex items-center justify-center mb-3">
                    {step.num}
                  </div>
                  <p className="text-sm font-semibold text-ink mb-1">{step.title}</p>
                  <p className="text-xs text-muted mb-3 leading-relaxed">{step.desc}</p>
                  <span className="text-xs text-green font-medium group-hover:text-green-deep transition-colors">
                    {step.cta}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          {loadingStats ? (
            <>
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
            </>
          ) : (
            <>
              <StatCard
                label="Valuaciones este mes"
                value={stats!.valuaciones_mes === 0 ? '—' : String(stats!.valuaciones_mes)}
                hint={stats!.valuaciones_mes === 0 ? 'Empieza valuando propiedades' : `${stats!.valuaciones_total} total`}
                href="/valuations/new"
                cta="Nueva valuación →"
              />
              <StatCard
                label="Leads activos"
                value={stats!.leads_activos === 0 ? '—' : String(stats!.leads_activos)}
                hint={stats!.leads_activos === 0 ? 'Agrega tus primeros leads' : undefined}
                href="/crm"
                cta="Ir al CRM →"
              />
              <StatCard
                label="Valuación promedio"
                value={stats!.valuacion_promedio === 0 ? '—' : formatMXN(stats!.valuacion_promedio)}
                hint={stats!.valuacion_promedio === 0 ? 'Aparece al hacer valuaciones' : undefined}
              />
            </>
          )}
        </div>

        {/* Acciones rápidas */}
        <div className="bg-card border border-line rounded-2xl p-6 mb-6">
          <h3 className="font-semibold text-ink mb-4 text-sm">Acciones rápidas</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <QuickAction
              href="/valuations/new"
              icon={Building2}
              title="Nueva valuación"
              desc="Valúa una propiedad con IA en segundos"
            />
            <QuickAction
              href="/crm"
              icon={Users}
              title="Agregar lead"
              desc="Registra un nuevo cliente potencial"
            />
            <QuickAction
              href="/matching"
              icon={ArrowLeftRight}
              title="Matching IA"
              desc="Cruza leads con tu inventario"
            />
            <QuickAction
              href="/market"
              icon={TrendingUp}
              title="Análisis de zona"
              desc="Tendencias y precios por colonia"
            />
            <QuickAction
              href="/documents"
              icon={FileSearch}
              title="Subir documento"
              desc="OCR de escrituras y prediales"
            />
            <QuickAction
              href="/opportunities"
              icon={Zap}
              title="Oportunidades"
              desc="Propiedades con potencial de captación"
            />
          </div>
        </div>

        {/* Valuaciones recientes */}
        <div className="bg-card border border-line rounded-2xl p-6">
          <h3 className="font-semibold text-ink mb-4 text-sm">Valuaciones recientes</h3>
          {loadingStats ? (
            <div className="flex flex-col gap-3">
              {[0, 1, 2].map(i => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="w-11 h-11 flex-shrink-0" />
                  <div className="flex-1 flex flex-col gap-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                  <Skeleton className="h-5 w-24 flex-shrink-0" />
                </div>
              ))}
            </div>
          ) : recentValuations.length === 0 ? (
            <div className="py-12 text-center">
              <Building2 className="w-10 h-10 text-muted mx-auto mb-3 opacity-40" />
              <p className="text-muted text-sm">Aún no has hecho valuaciones</p>
              <Link
                href="/valuations/new"
                className="mt-4 inline-flex items-center gap-2 bg-green text-white text-sm font-medium px-5 py-2.5 rounded-full hover:bg-green-deep transition-colors"
              >
                Valuar mi primera propiedad
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {recentValuations.map(v => (
                <Link
                  key={v.id}
                  href={`/valuations/${v.id}`}
                  className="flex items-center gap-4 p-3 rounded-xl hover:bg-soft transition-colors group"
                >
                  <div className="w-9 h-9 rounded-xl bg-green-soft flex items-center justify-center flex-shrink-0">
                    <Building2 className="w-4 h-4 text-green-deep" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate capitalize">
                      {v.property_type} en {v.city}
                    </p>
                    <p className="text-xs text-muted truncate">{v.address}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    {v.price_estimate ? (
                      <p className="text-sm font-semibold text-ink">{formatMXN(v.price_estimate)}</p>
                    ) : (
                      <span className="text-xs text-amber-600">Pendiente</span>
                    )}
                  </div>
                </Link>
              ))}
              <Link
                href="/valuations"
                className="text-xs text-green font-medium hover:text-green-deep transition-colors mt-1 inline-block"
              >
                Ver todas las valuaciones →
              </Link>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

function StatCard({
  label, value, hint, href, cta
}: {
  label: string; value: string; hint?: string; href?: string; cta?: string;
}) {
  return (
    <div className="bg-card border border-line rounded-2xl p-5">
      <p className="text-xs text-muted font-medium mb-2">{label}</p>
      <p className="text-3xl font-bold text-ink tracking-tight mb-1">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
      {href && cta && (
        <Link href={href} className="text-xs text-green font-medium hover:text-green-deep mt-2 inline-block">
          {cta}
        </Link>
      )}
    </div>
  );
}

function StatCardSkeleton() {
  return (
    <div className="bg-card border border-line rounded-2xl p-5">
      <Skeleton className="h-3 w-32 mb-3" />
      <Skeleton className="h-8 w-20 mb-2" />
      <Skeleton className="h-3 w-24" />
    </div>
  );
}

function QuickAction({
  href, icon: Icon, title, desc
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-4 p-4 rounded-xl border border-line hover:border-green-line hover:bg-green-soft transition-colors group"
    >
      <div className="w-10 h-10 rounded-xl bg-green-soft text-green flex items-center justify-center flex-shrink-0 group-hover:bg-green group-hover:text-white transition-colors">
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-sm font-semibold text-ink">{title}</p>
        <p className="text-xs text-muted">{desc}</p>
      </div>
    </Link>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getSession(ctx);
  if (!session) {
    return { redirect: { destination: '/auth/login', permanent: false } };
  }
  return { props: {} };
};
