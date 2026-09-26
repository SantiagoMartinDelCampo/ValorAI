/**
 * /opportunities
 * Centro de oportunidades — alertas accionables generadas desde los datos
 * propios del agente (leads, valuaciones, comparables, análisis de mercado).
 */
import { useEffect, useState } from 'react';
import { GetServerSideProps } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import Link from 'next/link';
import AppLayout from '@/components/layout/AppLayout';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import {
  Zap, Flame, TrendingUp, TrendingDown, Users, Handshake,
  ImageOff, Clock, ArrowRight, RefreshCw,
} from 'lucide-react';

interface Opportunity {
  id: string;
  type: string;
  severity: 'alta' | 'media';
  title: string;
  description: string;
  action_label: string;
  action_href: string;
}

interface Meta {
  total: number;
  leads_count: number;
  valuations_count: number;
}

const TYPE_ICONS: Record<string, typeof Zap> = {
  lead_nuevo: Clock,
  lead_desatendido: Users,
  oferta_en_curso: Handshake,
  precio_bajo: TrendingDown,
  sobreprecio: TrendingUp,
  match_caliente: Flame,
  zona_en_alza: TrendingUp,
  valuacion_incompleta: ImageOff,
};

const FILTERS = [
  { key: '', label: 'Todas' },
  { key: 'alta', label: 'Prioridad alta' },
  { key: 'media', label: 'Prioridad media' },
];

export default function OpportunitiesPage() {
  const { t, locale } = useTranslation();
  const [opps, setOpps] = useState<Opportunity[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/opportunities');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? t('Error al cargar oportunidades'));
      setOpps(json.data);
      setMeta(json.meta);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Error de conexión'));
    } finally {
      setLoading(false);
    }
  }

  // Carga única al montar
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  const visible = filter ? opps.filter(o => o.severity === filter) : opps;
  const altas = opps.filter(o => o.severity === 'alta').length;

  return (
    <AppLayout title={t('Oportunidades')}>
      <div className="max-w-5xl mx-auto">

        <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
          <div>
            <h2 className="text-2xl font-bold text-ink tracking-tight">{t('Detección de oportunidades')}</h2>
            <p className="text-muted text-sm mt-1">
              {t('Alertas accionables generadas desde tus leads, valuaciones, comparables y análisis de mercado.')}
            </p>
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-2 text-sm text-muted hover:text-ink border border-line rounded-lg px-3 py-2 transition-colors disabled:opacity-40"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
            {t('Actualizar')}
          </button>
        </div>

        {/* ── Resumen + filtros ── */}
        {!loading && opps.length > 0 && (
          <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
            <p className="text-sm text-muted">
              <span className="font-semibold text-ink">{opps.length}</span>{' '}
              {locale === 'en'
                ? `opportunit${opps.length !== 1 ? 'ies' : 'y'} detected`
                : `oportunidad${opps.length !== 1 ? 'es' : ''} detectada${opps.length !== 1 ? 's' : ''}`}
              {altas > 0 && <> · <span className="font-semibold text-red-600">{locale === 'en' ? `${altas} high priority` : `${altas} de prioridad alta`}</span></>}
            </p>
            <div className="flex gap-1.5">
              {FILTERS.map(f => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors',
                    filter === f.key
                      ? 'bg-ink text-card border-ink'
                      : 'bg-card text-muted border-line hover:text-ink'
                  )}
                >
                  {t(f.label)}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-3 mb-4">{error}</p>
        )}

        {/* ── Lista ── */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-card border border-line rounded-2xl h-24 animate-pulse" />
            ))}
          </div>
        ) : visible.length > 0 ? (
          <div className="space-y-3">
            {visible.map(opp => {
              const Icon = TYPE_ICONS[opp.type] ?? Zap;
              const alta = opp.severity === 'alta';
              return (
                <div
                  key={opp.id}
                  className="bg-card border border-line rounded-2xl p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-start gap-3 sm:gap-4 hover:border-line-strong transition-colors"
                >
                  <div className={cn(
                    'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0',
                    alta ? 'bg-red-50' : 'bg-green-soft'
                  )}>
                    <Icon className={cn('w-5 h-5', alta ? 'text-red-600' : 'text-green-deep')} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-ink text-sm">{opp.title}</h3>
                      <span className={cn(
                        'px-2 py-0.5 rounded-full text-[11px] font-semibold border',
                        alta
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      )}>
                        {alta ? t('Alta') : t('Media')}
                      </span>
                    </div>
                    <p className="text-sm text-muted mt-1 leading-relaxed">{opp.description}</p>
                  </div>
                  <Link
                    href={opp.action_href}
                    className="flex items-center gap-1 h-9 sm:h-auto pl-[52px] sm:pl-0 text-sm font-medium text-green-deep hover:text-ink transition-colors flex-shrink-0 sm:mt-1 w-full sm:w-auto"
                  >
                    {opp.action_label}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-14 h-14 rounded-2xl bg-green-soft flex items-center justify-center mb-5">
              <Zap className="w-7 h-7 text-green-deep" />
            </div>
            <h3 className="text-lg font-semibold text-ink mb-2">
              {opps.length > 0 ? t('Sin oportunidades con este filtro') : t('Todo en orden por ahora')}
            </h3>
            <p className="text-muted text-sm max-w-md leading-relaxed">
              {opps.length > 0
                ? t('Cambia el filtro para ver el resto de tus oportunidades.')
                : meta && (meta.leads_count === 0 || meta.valuations_count === 0)
                  ? t('Las oportunidades se generan desde tus datos. Agrega leads en el CRM, crea valuaciones con comparables y corre análisis de mercado — entre más uses ValorAI, más detecta.')
                  : t('No detectamos leads desatendidos, desviaciones de precio ni pendientes. Vuelve mañana o actualiza después de mover tu pipeline.')}
            </p>
            {meta && meta.valuations_count === 0 && (
              <Link
                href="/valuations/new"
                className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-green-deep hover:text-green"
              >
                {t('Crear primera valuación')} <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        )}

      </div>
    </AppLayout>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getServerSession(ctx.req, ctx.res, authOptions);
  if (!session) return { redirect: { destination: '/auth/login', permanent: false } };
  return { props: {} };
};
