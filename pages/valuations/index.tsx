/**
 * /valuations — Historial de valuaciones
 */
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import type { GetServerSideProps } from 'next';
import AppLayout from '@/components/layout/AppLayout';
import Skeleton from '@/components/ui/Skeleton';
import { formatMXN, formatDate, cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import type { Valuation } from '@/lib/types';
import { Building2, Key, Tag } from 'lucide-react';

const TYPE_LABELS: Record<string, string> = {
  casa: 'Casa', depto: 'Depto', local: 'Local', terreno: 'Terreno', oficina: 'Oficina',
};

const TREND_ICONS: Record<string, string> = {
  alza: '↗', estable: '→', baja: '↘',
};

export default function ValuationsPage() {
  const { t, locale } = useTranslation();
  const [valuations, setValuations] = useState<Valuation[]>([]);
  const [loading, setLoading]       = useState(true);
  const [filter, setFilter]         = useState<'all' | 'venta' | 'renta'>('all');

  useEffect(() => { fetchValuations(); }, []);

  async function fetchValuations() {
    setLoading(true);
    try {
      const res  = await fetch('/api/valuations?limit=50');
      const json = await res.json();
      if (json.ok) setValuations(json.data ?? []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  const filtered = filter === 'all'
    ? valuations
    : valuations.filter(v => v.operation_type === filter);

  const ventaCount = valuations.filter(v => v.operation_type === 'venta').length;
  const rentaCount = valuations.filter(v => v.operation_type === 'renta').length;

  return (
    <AppLayout title={t('Valuaciones')}>
      <div className="max-w-5xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-ink tracking-tight">{t('Valuaciones')}</h2>
            <p className="text-muted text-sm mt-1">
              {loading ? (
                <Skeleton className="h-3 w-32 inline-block" />
              ) : locale === 'en' ? (
                `${valuations.length} valuation${valuations.length !== 1 ? 's' : ''} in total`
              ) : (
                `${valuations.length} valuacion${valuations.length !== 1 ? 'es' : ''} en total`
              )}
            </p>
          </div>
          <Link
            href="/valuations/new"
            className="inline-flex items-center gap-2 bg-green text-white text-sm font-semibold px-5 py-2.5 rounded-full hover:bg-green-deep transition-colors"
          >
            {t('+ Nueva valuación')}
          </Link>
        </div>

        {/* Filtros Venta / Renta */}
        {!loading && valuations.length > 0 && (
          <div className="flex items-center gap-2 mb-5">
            {([
              { key: 'all',   label: `${t('Todas')} (${valuations.length})` },
              { key: 'venta', label: `${t('Venta')} (${ventaCount})` },
              { key: 'renta', label: `${t('Renta')} (${rentaCount})` },
            ] as const).map(f => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={cn(
                  'text-sm px-4 py-1.5 rounded-full border transition-all',
                  filter === f.key
                    ? 'bg-green text-white border-green'
                    : 'bg-card text-muted border-line hover:border-muted hover:text-ink'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}

        {/* Contenido */}
        {loading ? (
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3].map(i => (
              <ValuationRowSkeleton key={i} />
            ))}
          </div>
        ) : valuations.length === 0 ? (
          /* Empty state */
          <div className="bg-card border border-line rounded-2xl p-16 text-center">
            <Building2 className="w-10 h-10 text-muted mx-auto mb-4 opacity-40" />
            <h3 className="text-lg font-semibold text-ink mb-2">{t('Aún no hay valuaciones')}</h3>
            <p className="text-muted text-sm mb-6">
              {t('Valúa tu primera propiedad — venta o renta — con IA en segundos.')}
            </p>
            <Link
              href="/valuations/new"
              className="inline-flex items-center gap-2 bg-green text-white text-sm font-semibold px-6 py-3 rounded-full hover:bg-green-deep transition-colors"
            >
              {t('Empezar ahora')}
            </Link>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-card border border-line rounded-2xl p-12 text-center">
            <p className="text-muted text-sm">
              {t('No tienes valuaciones de {tipo} aún.', { tipo: t(filter) })}{' '}
              <button onClick={() => setFilter('all')} className="text-green hover:underline">
                {t('Ver todas')}
              </button>
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filtered.map(v => (
              <ValuationRow key={v.id} valuation={v} />
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

// ─── Skeleton row ─────────────────────────────────────────────────────────────
function ValuationRowSkeleton() {
  return (
    <div className="bg-card border border-line rounded-2xl p-5 flex items-center gap-4">
      <Skeleton className="w-11 h-11 rounded-xl flex-shrink-0" />
      <div className="flex-1 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-5 w-14 rounded-full" />
        </div>
        <Skeleton className="h-3 w-64" />
        <Skeleton className="h-3 w-24" />
      </div>
      <div className="flex flex-col gap-2 items-end flex-shrink-0">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
  );
}

// ─── Fila de valuación ────────────────────────────────────────────────────────
function ValuationRow({ valuation: v }: { valuation: Valuation }) {
  const { t, locale } = useTranslation();
  const isRenta    = v.operation_type === 'renta';
  const isComplete = v.status === 'complete';
  const trend      = v.market_trend ? TREND_ICONS[v.market_trend] : '';

  return (
    <Link
      href={`/valuations/${v.id}`}
      className="bg-card border border-line rounded-2xl p-5 flex items-center gap-4 hover:border-green/40 hover:shadow-sm transition-all group"
    >
      {/* Icono de tipo de operación */}
      <div className={cn(
        'w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0',
        isRenta ? 'bg-blue-50 dark:bg-blue-950/40' : 'bg-green-soft'
      )}>
        {isRenta
          ? <Key className="w-5 h-5 text-blue-600 dark:text-blue-300" />
          : <Tag className="w-5 h-5 text-green-deep" />}
      </div>

      {/* Info principal */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
          <p className="font-semibold text-ink truncate">
            {v.title?.trim() || `${t(TYPE_LABELS[v.property_type] ?? v.property_type)} ${t('en')} ${v.city}`}
          </p>
          <span className={cn(
            'text-xs font-medium px-2 py-0.5 rounded-full border flex-shrink-0',
            isRenta
              ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-300 dark:border-blue-900/60'
              : 'bg-green-soft text-green-deep border-green-line'
          )}>
            {isRenta ? t('Renta') : t('Venta')}
          </span>
        </div>
        <p className="text-xs text-muted truncate">{v.address}</p>
        <p className="text-xs text-muted mt-0.5">{formatDate(v.created_at, locale)}</p>
      </div>

      {/* Precio */}
      <div className="text-right flex-shrink-0">
        {isComplete ? (
          <>
            <p className="font-bold text-ink">
              {formatMXN(v.price_estimate!)}
              {isRenta && <span className="text-xs text-muted font-normal">{t('/mes')}</span>}
            </p>
            <p className="text-xs text-muted mt-0.5">
              {trend} {v.confidence}% {t('confianza')}
            </p>
            {isRenta && v.annual_yield_pct != null && (
              <p className="text-xs text-green-deep font-medium mt-0.5">
                {v.annual_yield_pct.toFixed(1)}% {t('rendimiento')}
              </p>
            )}
          </>
        ) : (
          <span className="text-xs text-amber-600 bg-amber-50 border border-amber-200 px-2 py-1 rounded-full">
            {t('Pendiente')}
          </span>
        )}
      </div>

      {/* Flecha */}
      <svg
        className="w-4 h-4 text-muted group-hover:text-green transition-colors flex-shrink-0"
        fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
      </svg>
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
