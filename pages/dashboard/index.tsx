/**
 * /dashboard — Panel principal
 *
 * Cambios 2026-06-05:
 * - Añadida sección "Tu uso este mes" con UsageBar de valuaciones y descripciones
 *   Datos vienen de /api/usage (UsageSnapshot del plan activo)
 *
 * Cambios 2026-06-04:
 * - Reemplazado localStorage por API /api/profile (onboarding_dismissed en Supabase)
 * - Añadido 4º KPI: Descripciones generadas
 * - Añadida gráfica semanal SVG de valuaciones (últimas 8 semanas)
 */
import { GetServerSideProps } from 'next';
import { useSession } from 'next-auth/react';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import Skeleton from '@/components/ui/Skeleton';
import UsageBar from '@/components/ui/UsageBar';
import { formatMXN, placeName } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import Link from 'next/link';
import { Building2, Users, TrendingUp, ArrowLeftRight, FileSearch, Zap, FileImage } from 'lucide-react';
import type { Valuation, Lead } from '@/lib/types';
import type { UsageSnapshot } from '@/lib/usage';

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
  descripciones_total: number;
}

interface WeekPoint {
  week: string;
  venta: number;
  renta: number;
}

export default function DashboardPage() {
  const { t } = useTranslation();
  const { data: session } = useSession();
  const firstName = session?.user?.name?.split(' ')[0] ?? '';
  const greeting = t(getGreeting());

  // Onboarding — cargado desde Supabase vía /api/profile
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingLoaded, setOnboardingLoaded] = useState(false);

  // Stats
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [recentValuations, setRecentValuations] = useState<Valuation[]>([]);

  // Uso del plan
  const [usage, setUsage] = useState<UsageSnapshot | null>(null);
  const [loadingUsage, setLoadingUsage] = useState(true);

  // Gráfica semanal
  const [weeklyData, setWeeklyData] = useState<WeekPoint[]>([]);
  const [loadingChart, setLoadingChart] = useState(true);

  // ── Cargar estado de onboarding desde Supabase ────────────────────────────
  useEffect(() => {
    async function loadOnboarding() {
      try {
        const res = await fetch('/api/profile');
        const json = await res.json();
        if (json.ok && !json.data.onboarding_dismissed) {
          setShowOnboarding(true);
        }
      } catch {
        // Si falla el fetch, mostramos el banner por defecto
        setShowOnboarding(true);
      } finally {
        setOnboardingLoaded(true);
      }
    }
    loadOnboarding();
  }, []);

  // ── Cargar snapshot de uso del plan ──────────────────────────────────────
  useEffect(() => {
    async function fetchUsage() {
      setLoadingUsage(true);
      try {
        const res = await fetch('/api/usage');
        const json = await res.json();
        if (json.ok) setUsage(json.data as UsageSnapshot);
      } catch (e) {
        console.error('[dashboard] usage fetch error:', e);
      } finally {
        setLoadingUsage(false);
      }
    }
    fetchUsage();
  }, []);

  // ── Cargar stats principales ──────────────────────────────────────────────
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

        const descriptions = valuations.filter(v => v.ai_description).length;

        setStats({
          valuaciones_mes: thisMonthValuations.length,
          leads_activos: leads.length,
          valuaciones_total: valuations.length,
          valuacion_promedio: avgPrice,
          descripciones_total: descriptions,
        });
        setRecentValuations(valuations.slice(0, 5));
      } catch (e) {
        console.error(e);
        setStats({
          valuaciones_mes: 0,
          leads_activos: 0,
          valuaciones_total: 0,
          valuacion_promedio: 0,
          descripciones_total: 0,
        });
      } finally {
        setLoadingStats(false);
      }
    }
    fetchStats();
  }, []);

  // ── Cargar datos semanales ────────────────────────────────────────────────
  useEffect(() => {
    async function fetchWeekly() {
      setLoadingChart(true);
      try {
        const res = await fetch('/api/valuations/stats');
        const json = await res.json();
        if (json.ok) {
          setWeeklyData(json.data.weekly ?? []);
          // Actualizar el contador de descripciones con el valor preciso del servidor
          if (json.data.descriptions_total != null) {
            setStats(prev => prev
              ? { ...prev, descripciones_total: json.data.descriptions_total }
              : prev
            );
          }
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingChart(false);
      }
    }
    fetchWeekly();
  }, []);

  // ── Descartar onboarding → guardar en Supabase ────────────────────────────
  async function dismissOnboarding() {
    setShowOnboarding(false);
    try {
      await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ onboarding_dismissed: true }),
      });
    } catch (e) {
      console.error('[dismissOnboarding]', e);
    }
  }

  return (
    <AppLayout title={t('Dashboard')}>
      <div className="max-w-5xl mx-auto">
        {/* Bienvenida */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-ink tracking-tight">
            {greeting}{firstName ? `, ${firstName}` : ''}
          </h2>
          <p className="text-muted text-sm mt-1">
            {t('Aquí está el resumen de tu actividad en ValorAI.')}
          </p>
        </div>

        {/* Banner de onboarding — solo visible hasta que el usuario lo descarte */}
        {onboardingLoaded && showOnboarding && (
          <div className="bg-green-soft border border-green-line rounded-2xl p-6 mb-6 relative">
            <button
              onClick={dismissOnboarding}
              className="absolute top-4 right-4 text-muted hover:text-ink text-lg leading-none"
              aria-label={t('Cerrar')}
            >
              ×
            </button>
            <p className="text-sm font-semibold text-green-deep mb-4">
              {t('¡Bienvenido a ValorAI! Empieza con estos 3 pasos:')}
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
                  <p className="text-sm font-semibold text-ink mb-1">{t(step.title)}</p>
                  <p className="text-xs text-muted mb-3 leading-relaxed">{t(step.desc)}</p>
                  <span className="text-xs text-green font-medium group-hover:text-green-deep transition-colors">
                    {t(step.cta)}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* KPI Cards — 4 métricas */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          {loadingStats ? (
            <>
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
            </>
          ) : (
            <>
              <StatCard
                label={t('Valuaciones este mes')}
                value={stats!.valuaciones_mes === 0 ? '—' : String(stats!.valuaciones_mes)}
                hint={stats!.valuaciones_mes === 0 ? t('Empieza ahora') : `${stats!.valuaciones_total} total`}
                href="/valuations/new"
                cta={t('Nueva →')}
              />
              <StatCard
                label={t('Leads activos')}
                value={stats!.leads_activos === 0 ? '—' : String(stats!.leads_activos)}
                hint={stats!.leads_activos === 0 ? t('Agrega leads') : undefined}
                href="/crm"
                cta={t('Ir al CRM →')}
              />
              <StatCard
                label={t('Valuación promedio')}
                value={stats!.valuacion_promedio === 0 ? '—' : formatMXN(stats!.valuacion_promedio)}
                hint={stats!.valuacion_promedio === 0 ? t('Al hacer valuaciones') : undefined}
              />
              <StatCard
                label={t('Descripciones IA')}
                value={stats!.descripciones_total === 0 ? '—' : String(stats!.descripciones_total)}
                hint={stats!.descripciones_total === 0 ? t('Sube fotos a una valuación') : t('generadas con IA')}
              />
            </>
          )}
        </div>

        {/* Uso del plan */}
        <div className="bg-card border border-line rounded-2xl p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-ink text-sm">{t('Tu uso este mes')}</h3>
            {usage && (
              <Link
                href="/pricing"
                className="text-xs text-green-deep font-medium hover:text-ink transition-colors py-2 -my-2"
              >
                {usage.plan === 'trial' ? t('Activar plan →') : `Plan ${usage.plan}`}
              </Link>
            )}
          </div>
          {loadingUsage ? (
            <div className="space-y-4">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : usage ? (
            <div className="space-y-4">
              <UsageBar
                label={t('Valuaciones')}
                used={usage.valuations.used}
                limit={usage.valuations.limit}
                suffix={t('/mes')}
              />
              <UsageBar
                label={t('Descripciones IA')}
                used={usage.descriptions.used}
                limit={usage.descriptions.limit}
                suffix={t('/mes')}
              />
              {usage.pdf_reports.limit > 0 && (
                <UsageBar
                  label="PDF Reports"
                  used={usage.pdf_reports.used}
                  limit={usage.pdf_reports.limit}
                  suffix={t('/mes')}
                />
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">{t('No se pudo cargar el uso.')}</p>
          )}
        </div>

        {/* Gráfica semanal */}
        <div className="bg-card border border-line rounded-2xl p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-ink text-sm">{t('Valuaciones por semana')}</h3>
            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-green inline-block" />
                {t('Venta')}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-muted inline-block" />
                {t('Renta')}
              </span>
            </div>
          </div>
          {loadingChart ? (
            <div className="flex items-end gap-2 h-24">
              {[4, 7, 3, 6, 5, 8, 4, 6].map((h, i) => (
                <div key={i} className="flex-1 flex flex-col gap-1">
                  <Skeleton className={`w-full rounded-sm h-${h * 2}`} />
                </div>
              ))}
            </div>
          ) : (
            <WeeklyChart data={weeklyData} />
          )}
        </div>

        {/* Acciones rápidas */}
        <div className="bg-card border border-line rounded-2xl p-6 mb-6">
          <h3 className="font-semibold text-ink mb-4 text-sm">{t('Acciones rápidas')}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <QuickAction
              href="/valuations/new"
              icon={Building2}
              title={t('Nueva valuación')}
              desc={t('Valúa una propiedad con IA en segundos')}
            />
            <QuickAction
              href="/crm"
              icon={Users}
              title={t('Agregar lead')}
              desc={t('Registra un nuevo cliente potencial')}
            />
            <QuickAction
              href="/matching"
              icon={ArrowLeftRight}
              title={t('Matching IA')}
              desc={t('Cruza leads con tu inventario')}
            />
            <QuickAction
              href="/market"
              icon={TrendingUp}
              title={t('Análisis de zona')}
              desc={t('Tendencias y precios por colonia')}
            />
            <QuickAction
              href="/documents"
              icon={FileSearch}
              title={t('Subir documento')}
              desc={t('OCR de escrituras y prediales')}
            />
            <QuickAction
              href="/opportunities"
              icon={Zap}
              title={t('Oportunidades')}
              desc={t('Propiedades con potencial de captación')}
            />
          </div>
        </div>

        {/* Valuaciones recientes */}
        <div className="bg-card border border-line rounded-2xl p-6">
          <h3 className="font-semibold text-ink mb-4 text-sm">{t('Valuaciones recientes')}</h3>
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
              <p className="text-muted text-sm">{t('Aún no has hecho valuaciones')}</p>
              <Link
                href="/valuations/new"
                className="mt-4 inline-flex items-center gap-2 bg-ink text-card text-sm font-medium px-5 py-2.5 rounded-xl hover:opacity-90 transition-opacity"
              >
                {t('Valuar mi primera propiedad')}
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
                    <p className="text-sm font-medium text-ink truncate">
                      {placeName(`${t(v.property_type)} ${t('en')} ${v.city}`)}
                    </p>
                    <p className="text-xs text-muted truncate">{v.address}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    {v.price_estimate ? (
                      <p className="text-sm font-semibold text-ink">{formatMXN(v.price_estimate)}</p>
                    ) : (
                      <span className="text-xs text-amber-600">{t('Pendiente')}</span>
                    )}
                  </div>
                </Link>
              ))}
              <Link
                href="/valuations"
                className="text-xs text-green-deep font-medium hover:text-ink transition-colors mt-1 inline-block py-2"
              >
                {t('Ver todas las valuaciones →')}
              </Link>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

// ─── Gráfica semanal SVG ──────────────────────────────────────────────────────

function WeeklyChart({ data }: { data: WeekPoint[] }) {
  const { t } = useTranslation();
  if (data.length === 0) {
    return (
      <div className="h-24 flex items-center justify-center text-muted text-sm">
        {t('Sin datos aún')}
      </div>
    );
  }

  const maxVal = Math.max(...data.map(d => d.venta + d.renta), 1);
  const chartH  = 96; // px
  const barW    = 20;
  const gap     = 8;
  const groupW  = barW * 2 + gap;
  const groupGap = 12;
  const totalW  = data.length * (groupW + groupGap) - groupGap;

  function barH(v: number) {
    return Math.max(2, (v / maxVal) * chartH);
  }

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${totalW} ${chartH + 20}`}
        className="w-full"
        style={{ minWidth: `${totalW}px`, maxHeight: '120px' }}
        aria-label={t('Valuaciones por semana')}
      >
        {data.map((d, i) => {
          const x = i * (groupW + groupGap);
          const hVenta = barH(d.venta);
          const hRenta = barH(d.renta);
          const labelX = x + groupW / 2;

          return (
            <g key={d.week}>
              {/* Barra venta */}
              <rect
                x={x}
                y={chartH - hVenta}
                width={barW}
                height={hVenta}
                rx={3}
                className="fill-green"
                opacity={0.85}
              />
              {/* Barra renta */}
              <rect
                x={x + barW + gap}
                y={chartH - hRenta}
                width={barW}
                height={hRenta}
                rx={3}
                fill="var(--muted)"
                opacity={0.85}
              />
              {/* Etiqueta semana */}
              <text
                x={labelX}
                y={chartH + 14}
                textAnchor="middle"
                fontSize={9}
                className="fill-muted"
                style={{ fill: 'var(--color-muted, #9ca3af)', fontFamily: 'inherit' }}
              >
                {d.week}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ─── Subcomponentes ───────────────────────────────────────────────────────────

function StatCard({
  label, value, hint, href, cta
}: {
  label: string; value: string; hint?: string; href?: string; cta?: string;
}) {
  return (
    <div className="bg-card border border-line rounded-2xl p-5">
      <p className="text-xs text-muted font-medium mb-2">{label}</p>
      <p className="text-2xl sm:text-3xl font-medium text-ink tracking-tight mb-1 tabular">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
      {href && cta && (
        <Link href={href} className="text-xs text-green-deep font-medium hover:text-ink mt-1 inline-block py-2">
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
  const session = await getServerSession(ctx.req, ctx.res, authOptions);
  if (!session) {
    return { redirect: { destination: '/auth/login', permanent: false } };
  }
  return { props: {} };
};
