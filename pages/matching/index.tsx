/**
 * /matching — Matching inteligente de leads con valuaciones
 */
import { useState, useEffect, ComponentType } from 'react';
import { GetServerSideProps } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import Link from 'next/link';
import AppLayout from '@/components/layout/AppLayout';
import Skeleton from '@/components/ui/Skeleton';
import { formatMXN, cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { ArrowLeftRight, Users, Building2, RefreshCw } from 'lucide-react';
import type { MatchResult } from '@/lib/types';

const SCORE_COLOR = (score: number) => {
  if (score >= 80) return 'text-green-deep bg-green-soft border-green-line';
  if (score >= 60) return 'text-ink bg-soft border-line';
  if (score >= 40) return 'text-amber-700 bg-amber-50 border-amber-200';
  return 'text-muted bg-soft border-line';
};

const STATUS_LABELS: Record<string, string> = {
  nuevo: 'Nuevo', contactado: 'Contactado', visita: 'Visita',
  oferta: 'Oferta', cerrado: 'Cerrado', perdido: 'Perdido',
};

const TYPE_LABELS: Record<string, string> = {
  casa: 'Casa', depto: 'Depto', local: 'Local', terreno: 'Terreno', oficina: 'Oficina',
};

export default function MatchingPage() {
  const { t, locale } = useTranslation();
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState<{ leads_count: number; valuations_count: number; matches_count: number; has_data: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Carga única al montar
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchMatches(); }, []);

  async function fetchMatches() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/matching');
      const json = await res.json();
      if (json.ok) {
        setMatches(json.data ?? []);
        setMeta(json.meta ?? null);
      } else {
        setError(json.error ?? t('Error al cargar matches'));
      }
    } catch {
      setError(t('Error de red'));
    } finally {
      setLoading(false);
    }
  }

  const noLeads      = meta && meta.leads_count === 0;
  const noValuations = meta && meta.valuations_count === 0;
  const hasData      = meta?.has_data;

  return (
    <AppLayout title={t('Matching IA')}>
      <div className="max-w-5xl mx-auto">

        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-ink tracking-tight">{t('Matching inteligente')}</h2>
            <p className="text-muted text-sm mt-1">
              {loading ? (
                <Skeleton className="h-3 w-48 inline-block" />
              ) : meta?.has_data ? (
                t('{n} compatibilidades encontradas entre {l} leads y {v} valuaciones', {
                  n: meta.matches_count, l: meta.leads_count, v: meta.valuations_count,
                })
              ) : (
                t('La IA cruza tus leads con tu inventario y detecta los pares perfectos.')
              )}
            </p>
          </div>
          {!loading && hasData && (
            <button
              onClick={fetchMatches}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-sm text-muted hover:text-ink hover:bg-soft transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" /> {t('Actualizar')}
            </button>
          )}
        </div>

        {loading ? (
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3].map(i => (
              <MatchSkeleton key={i} />
            ))}
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center">
            <p className="text-red-600 text-sm">{error}</p>
            <button onClick={fetchMatches} className="mt-3 text-sm text-red-600 hover:underline">
              {t('Reintentar')}
            </button>
          </div>
        ) : noLeads ? (
          <EmptyState
            icon={Users}
            title={t('No tienes leads aún')}
            description={t('Agrega leads a tu CRM primero. Una vez que tengas contactos registrados, la IA los cruzará con tus propiedades.')}
            href="/crm"
            cta={t('Ir al CRM')}
          />
        ) : noValuations ? (
          <EmptyState
            icon={Building2}
            title={t('No tienes valuaciones completadas')}
            description={t('Registra y valúa propiedades primero. La IA necesita tener un inventario de propiedades para cruzar con tus leads.')}
            href="/valuations/new"
            cta={t('Nueva valuación')}
          />
        ) : matches.length === 0 ? (
          <div className="bg-card border border-line rounded-2xl p-12 text-center">
            <div className="w-14 h-14 rounded-2xl bg-green-soft flex items-center justify-center mx-auto mb-5">
              <ArrowLeftRight className="w-7 h-7 text-green-deep" />
            </div>
            <h3 className="text-lg font-semibold text-ink mb-2">{t('Sin matches compatibles')}</h3>
            <p className="text-muted text-sm max-w-sm mx-auto leading-relaxed">
              {locale === 'en'
                ? `You have ${meta?.leads_count} lead${meta?.leads_count !== 1 ? 's' : ''} and ${meta?.valuations_count} valuation${meta?.valuations_count !== 1 ? 's' : ''}, but the budgets and property types don't match closely enough.`
                : `Tienes ${meta?.leads_count} lead${meta?.leads_count !== 1 ? 's' : ''} y ${meta?.valuations_count} valuacion${meta?.valuations_count !== 1 ? 'es' : ''}, pero los presupuestos y tipos de propiedad no coinciden suficientemente.`}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {matches.map((m, i) => (
              <MatchCard key={`${m.lead_id}-${m.valuation_id}`} match={m} rank={i + 1} />
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

// ─── Match card ───────────────────────────────────────────────────────────────
function MatchCard({ match: m, rank }: { match: MatchResult; rank: number }) {
  const { t } = useTranslation();
  const isRenta = m.valuation_operation_type === 'renta';

  return (
    <div className="bg-card border border-line rounded-2xl p-5 hover:border-green/30 transition-all">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        {/* Score + Rank */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-muted w-5 text-center">#{rank}</span>
          <span className={cn(
            'text-sm font-bold px-3 py-1 rounded-full border',
            SCORE_COLOR(m.compatibility_score)
          )}>
            {m.compatibility_score}% {t('compatible')}
          </span>
        </div>

        {/* Razones del match */}
        <div className="flex flex-wrap gap-1.5">
          {m.match_reasons.map(r => (
            <span key={r} className="text-xs text-muted bg-soft px-2 py-0.5 rounded-full border border-line">
              {r}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
        {/* Lead */}
        <Link
          href={`/crm`}
          className="bg-soft rounded-xl p-4 hover:bg-green-soft/50 transition-colors group"
        >
          <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">{t('Lead')}</p>
          <p className="font-semibold text-ink group-hover:text-green-deep transition-colors">{m.lead_name}</p>
          <p className="text-xs text-muted mt-0.5">{t(STATUS_LABELS[m.lead_status] ?? m.lead_status)}</p>
          {(m.lead_budget_min || m.lead_budget_max) && (
            <p className="text-xs text-muted mt-1">
              {t('Presupuesto:')} {m.lead_budget_min ? formatMXN(m.lead_budget_min) : '—'} – {m.lead_budget_max ? formatMXN(m.lead_budget_max) : '—'}
            </p>
          )}
          {m.lead_property_type && (
            <p className="text-xs text-muted mt-0.5">{t('Busca:')} {t(TYPE_LABELS[m.lead_property_type] ?? m.lead_property_type)}</p>
          )}
          {m.lead_phone && (
            <p className="text-xs text-green-deep mt-1 font-medium">{m.lead_phone}</p>
          )}
        </Link>

        {/* Valuación */}
        <Link
          href={`/valuations/${m.valuation_id}`}
          className="bg-soft rounded-xl p-4 hover:bg-green-soft/50 transition-colors group"
        >
          <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">
            {t('Propiedad')} · {isRenta ? t('Renta') : t('Venta')}
          </p>
          <p className="font-semibold text-ink group-hover:text-green-deep transition-colors truncate">
            {t(TYPE_LABELS[m.valuation_property_type] ?? m.valuation_property_type)} {t('en')} {m.valuation_city}
          </p>
          <p className="text-xs text-muted mt-0.5 truncate">{m.valuation_address}</p>
          <p className="text-sm font-bold text-ink mt-2">
            {formatMXN(m.valuation_price)}
            {isRenta && <span className="text-xs text-muted font-normal">{t('/mes')}</span>}
          </p>
          {m.valuation_confidence && (
            <p className="text-xs text-muted mt-0.5">{m.valuation_confidence}% {t('confianza')}</p>
          )}
        </Link>
      </div>
    </div>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────
function EmptyState({ icon: Icon, title, description, href, cta }: {
  icon: ComponentType<{ className?: string }>; title: string; description: string; href: string; cta: string;
}) {
  return (
    <div className="bg-card border border-line rounded-2xl p-16 text-center">
      <Icon className="w-12 h-12 text-muted mx-auto mb-4 opacity-40" />
      <h3 className="text-lg font-semibold text-ink mb-2">{title}</h3>
      <p className="text-muted text-sm mb-6 max-w-sm mx-auto leading-relaxed">{description}</p>
      <Link
        href={href}
        className="inline-flex items-center gap-2 bg-ink text-card text-sm font-medium px-6 py-3 rounded-xl hover:opacity-90 transition-opacity"
      >
        {cta}
      </Link>
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────
function MatchSkeleton() {
  return (
    <div className="bg-card border border-line rounded-2xl p-5">
      <div className="flex items-center gap-3 mb-4">
        <Skeleton className="h-7 w-28 rounded-full" />
        <Skeleton className="h-5 w-40 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
    </div>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getServerSession(ctx.req, ctx.res, authOptions);
  if (!session) return { redirect: { destination: '/auth/login', permanent: false } };
  return { props: {} };
};
