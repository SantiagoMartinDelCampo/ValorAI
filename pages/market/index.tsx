/**
 * /market — Análisis de mercado por zona con Gemini
 */
import { useState, FormEvent, useEffect } from 'react';
import { GetServerSideProps } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import AppLayout from '@/components/layout/AppLayout';
import AIRationale from '@/components/ui/AIRationale';
import { formatMXN, cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { TrendingUp, TrendingDown, Minus, Search, Clock, ChevronRight, Plus } from 'lucide-react';

// ─── Tipos ────────────────────────────────────────────────────────────────────
interface ComparableZone {
  name: string;
  price_per_sqm: number;
  vs_pct: number;
  trend: 'alza' | 'estable' | 'baja';
}

interface MarketAnalysis {
  id?: string;
  city: string;
  zone: string | null;
  property_type: string;
  operation: string;
  avg_price_per_sqm: number;
  avg_total_price: number;
  price_range: { low: number; high: number };
  trend: 'alza' | 'estable' | 'baja';
  trend_annual_pct: number;
  demand_level: 'alta' | 'media' | 'baja';
  supply_level: 'alta' | 'media' | 'baja';
  days_on_market_avg: number;
  absorption_rate: number;
  comparable_zones: ComparableZone[];
  key_insights: string[];
  opportunity: string;
  risk: string;
  best_time_to_act: string;
  recommendation: string;
  confidence: number;
  rationale: string;
  data_note: string;
  generated_at: string;
  calibrated_with: number;
}

interface SavedAnalysis {
  id: string;
  city: string;
  zone: string | null;
  property_type: string;
  operation: string;
  created_at: string;
  data: Omit<MarketAnalysis, 'id' | 'city' | 'zone' | 'property_type' | 'operation'>;
}

// ─── Config ───────────────────────────────────────────────────────────────────
const PROPERTY_TYPES = [
  { value: 'casa',     label: 'Casa' },
  { value: 'depto',    label: 'Departamento' },
  { value: 'local',    label: 'Local comercial' },
  { value: 'terreno',  label: 'Terreno' },
  { value: 'oficina',  label: 'Oficina' },
];

const TREND_CONFIG = {
  alza:    { icon: TrendingUp,   color: 'text-green-deep bg-green-soft border-green-line',  label: 'Mercado en alza' },
  estable: { icon: Minus,        color: 'text-ink bg-soft border-line',          label: 'Mercado estable' },
  baja:    { icon: TrendingDown, color: 'text-red-700 bg-red-50 border-red-200',             label: 'Mercado a la baja' },
};

const DEMAND_COLOR = {
  alta:  'text-green-deep bg-green-soft',
  media: 'text-amber-700 bg-amber-50',
  baja:  'text-red-700 bg-red-50',
};

const PROP_LABELS: Record<string, string> = {
  casa: 'Casa', depto: 'Depto', local: 'Local', terreno: 'Terreno', oficina: 'Oficina',
};

function savedToAnalysis(s: SavedAnalysis): MarketAnalysis {
  return {
    id: s.id,
    city: s.city,
    zone: s.zone,
    property_type: s.property_type,
    operation: s.operation,
    ...s.data,
  };
}

export default function MarketPage() {
  const { t, locale } = useTranslation();
  const [city,          setCity]          = useState('');
  const [zone,          setZone]          = useState('');
  const [propertyType,  setPropertyType]  = useState('casa');
  const [operation,     setOperation]     = useState<'venta' | 'renta'>('venta');
  const [loading,       setLoading]       = useState(false);
  const [error,         setError]         = useState<string | null>(null);
  const [result,        setResult]        = useState<MarketAnalysis | null>(null);
  const [showForm,      setShowForm]      = useState(true);
  const [savedList,     setSavedList]     = useState<SavedAnalysis[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);

  const isRenta = result?.operation === 'renta';

  // Cargar historial al montar
  useEffect(() => {
    fetch('/api/market')
      .then(r => r.json())
      .then(j => { if (j.ok) setSavedList(j.data ?? []); })
      .catch(() => {})
      .finally(() => setHistoryLoaded(true));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!city.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/market', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city: city.trim(),
          zone: zone.trim() || null,
          property_type: propertyType,
          operation,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        const analysis: MarketAnalysis = json.data;
        setResult(analysis);
        setShowForm(false);
        // Añadir al tope del historial si se guardó con id
        if (analysis.id) {
          const newSaved: SavedAnalysis = {
            id: analysis.id,
            city: analysis.city,
            zone: analysis.zone,
            property_type: analysis.property_type,
            operation: analysis.operation,
            created_at: analysis.generated_at,
            data: {
              avg_price_per_sqm: analysis.avg_price_per_sqm,
              avg_total_price:   analysis.avg_total_price,
              price_range:       analysis.price_range,
              trend:             analysis.trend,
              trend_annual_pct:  analysis.trend_annual_pct,
              demand_level:      analysis.demand_level,
              supply_level:      analysis.supply_level,
              days_on_market_avg: analysis.days_on_market_avg,
              absorption_rate:   analysis.absorption_rate,
              comparable_zones:  analysis.comparable_zones,
              key_insights:      analysis.key_insights,
              opportunity:       analysis.opportunity,
              risk:              analysis.risk,
              best_time_to_act:  analysis.best_time_to_act,
              recommendation:    analysis.recommendation,
              confidence:        analysis.confidence,
              rationale:         analysis.rationale,
              data_note:         analysis.data_note,
              generated_at:      analysis.generated_at,
              calibrated_with:   analysis.calibrated_with,
            },
          };
          setSavedList(prev => [newSaved, ...prev.filter(s => s.id !== analysis.id)]);
        }
      } else {
        setError(json.error ?? t('Error al generar análisis'));
      }
    } catch {
      setError(t('Error de red. Intenta de nuevo.'));
    } finally {
      setLoading(false);
    }
  }

  function handleSelectSaved(s: SavedAnalysis) {
    setResult(savedToAnalysis(s));
    setShowForm(false);
    setError(null);
  }

  function handleNewAnalysis() {
    setResult(null);
    setShowForm(true);
    setError(null);
  }

  return (
    <AppLayout title={t('Análisis de mercado')}>
      <div className="max-w-4xl mx-auto">

        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-ink tracking-tight">{t('Análisis de mercado')}</h2>
            <p className="text-muted text-sm mt-1">
              {t('Inteligencia de zona — precios, tendencias y oportunidades con IA.')}
            </p>
          </div>
          {!showForm && (
            <button
              onClick={handleNewAnalysis}
              className="flex items-center gap-1.5 text-sm font-medium bg-ink text-card px-4 py-2 rounded-xl hover:opacity-90 transition-opacity flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              {t('Nuevo análisis')}
            </button>
          )}
        </div>

        {/* Formulario de búsqueda */}
        {showForm && (
          <form onSubmit={handleSubmit} className="bg-card border border-line rounded-2xl p-5 mb-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">

              {/* Ciudad */}
              <div className="col-span-2 lg:col-span-1">
                <label className="block text-xs font-medium text-muted mb-1.5">{t('Ciudad *')}</label>
                <input
                  type="text"
                  value={city}
                  onChange={e => setCity(e.target.value)}
                  placeholder="Guadalajara, CDMX…"
                  required
                  className="w-full px-4 py-3 rounded-lg border border-line bg-card text-sm text-ink placeholder:text-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-line transition-colors"
                />
              </div>

              {/* Zona / Colonia */}
              <div className="col-span-2 lg:col-span-1">
                <label className="block text-xs font-medium text-muted mb-1.5">{t('Zona / Colonia')}</label>
                <input
                  type="text"
                  value={zone}
                  onChange={e => setZone(e.target.value)}
                  placeholder="Polanco, Zapopan…"
                  className="w-full px-4 py-3 rounded-lg border border-line bg-card text-sm text-ink placeholder:text-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-line transition-colors"
                />
              </div>

              {/* Tipo de propiedad */}
              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">{t('Tipo')}</label>
                <select
                  value={propertyType}
                  onChange={e => setPropertyType(e.target.value)}
                  className="w-full h-[46px] px-4 rounded-lg border border-line bg-card text-sm text-ink focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-line transition-colors"
                >
                  {PROPERTY_TYPES.map(pt => (
                    <option key={pt.value} value={pt.value}>{t(pt.label)}</option>
                  ))}
                </select>
              </div>

              {/* Operación */}
              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">{t('Operación')}</label>
                <div className="flex rounded-lg overflow-hidden border border-line bg-card h-[46px]">
                  {(['venta', 'renta'] as const).map(op => (
                    <button
                      key={op}
                      type="button"
                      onClick={() => setOperation(op)}
                      className={cn(
                        'flex-1 text-sm font-medium transition-colors capitalize',
                        operation === op
                          ? 'bg-ink text-card'
                          : 'text-muted hover:text-ink'
                      )}
                    >
                      {t(op)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !city.trim()}
              className="flex items-center gap-2 bg-ink text-card text-sm font-medium px-5 py-2.5 rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  {t('Analizando mercado…')}
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  {t('Analizar mercado')}
                </>
              )}
            </button>
          </form>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-5 mb-6 text-center">
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        )}

        {/* Resultados */}
        {result && <MarketResults data={result} isRenta={isRenta} />}

        {/* Empty state inicial */}
        {!result && !loading && !error && showForm && savedList.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-14 h-14 rounded-2xl bg-green-soft flex items-center justify-center mb-5">
              <TrendingUp className="w-7 h-7 text-green-deep" />
            </div>
            <h3 className="text-base font-semibold text-ink mb-2">
              {t('Ingresa ciudad y tipo de propiedad')}
            </h3>
            <p className="text-muted text-sm max-w-xs leading-relaxed">
              {t('La IA analizará precios, tendencias y oportunidades del mercado. Si tienes valuaciones en esa ciudad, las usará como datos de calibración.')}
            </p>
          </div>
        )}

        {/* Historial de análisis */}
        {historyLoaded && savedList.length > 0 && (
          <div className={cn('mt-6', result && 'mt-8')}>
            <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-3 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {t('Análisis anteriores')}
            </p>
            <div className="space-y-2">
              {savedList.map(s => {
                const isActive = result?.id === s.id;
                const trend = (s.data as any).trend as 'alza' | 'estable' | 'baja' | undefined;
                return (
                  <button
                    key={s.id}
                    onClick={() => handleSelectSaved(s)}
                    className={cn(
                      'w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border transition-colors text-left',
                      isActive
                        ? 'bg-green-soft border-green-line'
                        : 'bg-card border-line hover:border-muted'
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink truncate">
                        {t(PROP_LABELS[s.property_type] ?? s.property_type)}
                        {s.zone ? ` · ${s.zone}` : ''}
                        {`, ${s.city}`}
                        <span className="ml-1.5 text-xs font-normal text-muted capitalize">— {t(s.operation)}</span>
                      </p>
                      <p className="text-xs text-muted mt-0.5">
                        {new Date(s.created_at).toLocaleDateString(locale === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'short', year: 'numeric' })}
                        {trend && (
                          <span className={cn(
                            'ml-2 font-medium',
                            trend === 'alza' ? 'text-green-deep' : trend === 'baja' ? 'text-red-600' : 'text-muted'
                          )}>
                            {trend === 'alza' ? t('↗ alza') : trend === 'baja' ? t('↘ baja') : t('→ estable')}
                          </span>
                        )}
                      </p>
                    </div>
                    <ChevronRight className={cn('w-4 h-4 flex-shrink-0', isActive ? 'text-green-deep' : 'text-muted')} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

      </div>
    </AppLayout>
  );
}

// ─── Resultados ───────────────────────────────────────────────────────────────
function MarketResults({ data: d, isRenta }: { data: MarketAnalysis; isRenta: boolean }) {
  const { t, locale } = useTranslation();
  const trendCfg = TREND_CONFIG[d.trend] ?? TREND_CONFIG.estable;
  const TrendIcon = trendCfg.icon;
  const priceSuffix = isRenta ? t('/mes') : '';

  return (
    <div className="space-y-4">

      {/* Encabezado del resultado */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-lg font-bold text-ink">
            <span className="capitalize">{t(d.property_type)}</span> {t('en')} {d.zone ? `${d.zone}, ` : ''}{d.city}
            <span className="ml-2 text-sm font-normal text-muted capitalize">— {t(d.operation)}</span>
          </h3>
          {d.calibrated_with > 0 && (
            <p className="text-xs text-green font-medium mt-0.5">
              {locale === 'en'
                ? `Calibrated with ${d.calibrated_with} of your own valuation${d.calibrated_with !== 1 ? 's' : ''} in this city`
                : `Calibrado con ${d.calibrated_with} valuación${d.calibrated_with !== 1 ? 'es' : ''} propias en esta ciudad`}
            </p>
          )}
        </div>
        <span className={cn('flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border', trendCfg.color)}>
          <TrendIcon className="w-3.5 h-3.5" />
          {t(trendCfg.label)} · {d.trend_annual_pct > 0 ? '+' : ''}{d.trend_annual_pct.toFixed(1)}% {t('anual')}
        </span>
      </div>

      {/* Métricas principales */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MetricCard
          label={t('Precio promedio / m²')}
          value={`${formatMXN(d.avg_price_per_sqm)}${priceSuffix}`}
          sub={t('por metro cuadrado')}
        />
        <MetricCard
          label={t('Precio promedio total')}
          value={formatMXN(d.avg_total_price) + priceSuffix}
          sub={`${t('Rango:')} ${formatMXN(d.price_range.low)} – ${formatMXN(d.price_range.high)}`}
        />
        <MetricCard
          label={t('Días en mercado')}
          value={String(d.days_on_market_avg)}
          sub={t('promedio para cerrar')}
        />
        <MetricCard
          label={t('Tasa de absorción')}
          value={`${d.absorption_rate.toFixed(1)}%`}
          sub={t('del inventario/mes')}
        />
      </div>

      {/* Demanda y oferta */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-card border border-line rounded-xl p-4">
          <p className="text-xs text-muted mb-2">{t('Nivel de demanda')}</p>
          <span className={cn('text-sm font-bold px-3 py-1 rounded-full capitalize', DEMAND_COLOR[d.demand_level])}>
            {t(d.demand_level)}
          </span>
        </div>
        <div className="bg-card border border-line rounded-xl p-4">
          <p className="text-xs text-muted mb-2">{t('Nivel de oferta')}</p>
          <span className={cn('text-sm font-bold px-3 py-1 rounded-full capitalize', DEMAND_COLOR[d.supply_level])}>
            {t(d.supply_level)}
          </span>
        </div>
      </div>

      {/* Confianza */}
      <div className="bg-card border border-line rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-muted font-medium">{t('Confianza del análisis')}</span>
          <span className="text-xs font-bold text-ink">{d.confidence}%</span>
        </div>
        <div className="w-full bg-soft rounded-full h-1.5">
          <div
            className={cn('h-1.5 rounded-full', d.confidence >= 70 ? 'bg-green' : d.confidence >= 50 ? 'bg-amber-400' : 'bg-red-400')}
            style={{ width: `${d.confidence}%` }}
          />
        </div>
      </div>

      {/* Insights clave */}
      {d.key_insights?.length > 0 && (
        <div className="bg-card border border-line rounded-2xl p-5">
          <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-3">{t('Hallazgos clave')}</p>
          <ul className="space-y-2">
            {d.key_insights.map((insight, i) => (
              <li key={i} className="flex gap-2.5 text-sm text-ink">
                <span className="text-green flex-shrink-0 font-bold mt-0.5">→</span>
                {insight}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Oportunidad y riesgo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {d.opportunity && (
          <div className="bg-green-soft border border-green-line rounded-xl p-4">
            <p className="text-xs font-semibold text-green-deep mb-1.5">{t('Oportunidad')}</p>
            <p className="text-sm text-green-deep leading-relaxed">{d.opportunity}</p>
          </div>
        )}
        {d.risk && (
          <div className="bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 rounded-xl p-4">
            <p className="text-xs font-semibold text-red-700 mb-1.5">{t('Riesgo principal')}</p>
            <p className="text-sm text-red-700 leading-relaxed">{d.risk}</p>
          </div>
        )}
      </div>

      {/* Zonas comparables */}
      {d.comparable_zones?.length > 0 && (
        <div className="bg-card border border-line rounded-2xl p-5">
          <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-3">{t('Zonas comparables')}</p>
          <div className="space-y-2">
            {d.comparable_zones.map((z, i) => {
              const isPositive = z.vs_pct >= 0;
              const trendIcon = z.trend === 'alza' ? '↗' : z.trend === 'baja' ? '↘' : '→';
              return (
                <div key={i} className="flex items-center justify-between py-2 border-b border-line last:border-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-ink">{z.name}</span>
                    <span className="text-xs text-muted">{trendIcon}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-muted">{formatMXN(z.price_per_sqm)}/m²</span>
                    <span className={cn('font-semibold', isPositive ? 'text-green-deep' : 'text-red-700')}>
                      {isPositive ? '+' : ''}{z.vs_pct.toFixed(1)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Timing + Recomendación */}
      <div className="bg-card border border-line rounded-2xl p-5 space-y-3">
        {d.best_time_to_act && (
          <div>
            <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-1">{t('Mejor momento para actuar')}</p>
            <p className="text-sm text-ink">{d.best_time_to_act}</p>
          </div>
        )}
        <div className="pt-2 border-t border-line">
          <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-1">{t('Recomendación estratégica')}</p>
          <p className="text-sm text-ink leading-relaxed">{d.recommendation}</p>
        </div>
      </div>

      {/* Metodología + nota */}
      {d.rationale && <AIRationale text={d.rationale} label={t('Ver metodología del análisis')} />}

      {d.data_note && (
        <p className="text-xs text-muted leading-relaxed">
          {d.data_note} · Generado {new Date(d.generated_at).toLocaleDateString(locale === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      )}
    </div>
  );
}

// ─── Componentes auxiliares ───────────────────────────────────────────────────
function MetricCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-card border border-line rounded-xl p-4">
      <p className="text-xs text-muted mb-1">{label}</p>
      <p className="font-bold text-ink text-sm leading-tight">{value}</p>
      {sub && <p className="text-xs text-muted mt-0.5">{sub}</p>}
    </div>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getServerSession(ctx.req, ctx.res, authOptions);
  if (!session) return { redirect: { destination: '/auth/login', permanent: false } };
  return { props: {} };
};
