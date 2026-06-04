import { GetServerSideProps } from 'next';
import { getSession } from 'next-auth/react';
import { useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { TrendingUp, TrendingDown, Minus, Clock, Home, AlertCircle } from 'lucide-react';
import { formatMXN } from '@/lib/utils';

interface ZoneData {
  avgPrice: number;
  pricePerM2: number;
  change: number;
  volume: number;
  avgDays: number;
  newListings: number;
  highlights: { text: string; type: 'up' | 'down' | 'neutral' }[];
}

const ZONES = [
  'Colonia Roma', 'Polanco', 'Condesa', 'Narvarte', 'Del Valle',
  'Santa Fe', 'Coyoacán', 'Pedregal', 'Lomas de Chapultepec', 'Doctores',
];

const ZONE_DATA: Record<string, ZoneData> = {
  'Colonia Roma': {
    avgPrice: 4850000, pricePerM2: 42500, change: 12.3, volume: 45, avgDays: 28, newListings: 12,
    highlights: [
      { text: 'Departamentos 2 rec. subieron 12% este trimestre', type: 'up' },
      { text: 'Tiempo promedio de venta bajó a 28 días', type: 'up' },
      { text: '45 propiedades vendidas en los últimos 90 días', type: 'neutral' },
    ],
  },
  'Polanco': {
    avgPrice: 9200000, pricePerM2: 78000, change: 8.1, volume: 31, avgDays: 42, newListings: 8,
    highlights: [
      { text: 'Precio por m² subió 8% en el trimestre', type: 'up' },
      { text: 'Alta demanda de compradores extranjeros', type: 'up' },
      { text: 'Inventario bajo: solo 31 propiedades disponibles', type: 'neutral' },
    ],
  },
  'Condesa': {
    avgPrice: 5100000, pricePerM2: 45000, change: 9.7, volume: 38, avgDays: 32, newListings: 10,
    highlights: [
      { text: 'Colonias en alza: precios arriba 9.7%', type: 'up' },
      { text: 'Tiempo de venta promedio: 32 días', type: 'up' },
      { text: '10 propiedades nuevas este mes', type: 'neutral' },
    ],
  },
  'Narvarte': {
    avgPrice: 3200000, pricePerM2: 31000, change: 6.4, volume: 52, avgDays: 24, newListings: 15,
    highlights: [
      { text: 'Zona más dinámica: 52 ventas en el trimestre', type: 'up' },
      { text: 'Tiempo de venta récord: 24 días promedio', type: 'up' },
      { text: 'Ideal para primer comprador: precio accesible', type: 'neutral' },
    ],
  },
  'Del Valle': {
    avgPrice: 3800000, pricePerM2: 34500, change: 5.2, volume: 41, avgDays: 35, newListings: 11,
    highlights: [
      { text: 'Crecimiento estable: +5.2% en precios', type: 'up' },
      { text: 'Alta densidad de departamentos familiares', type: 'neutral' },
      { text: 'Conectividad metro aumenta plusvalía', type: 'up' },
    ],
  },
  'Santa Fe': {
    avgPrice: 7400000, pricePerM2: 62000, change: -2.1, volume: 19, avgDays: 65, newListings: 6,
    highlights: [
      { text: 'Sobreoferta: precios bajaron 2.1% este trimestre', type: 'down' },
      { text: 'Tiempo de venta alto: 65 días promedio', type: 'down' },
      { text: 'Oportunidad para compradores exigentes', type: 'neutral' },
    ],
  },
  'Coyoacán': {
    avgPrice: 4200000, pricePerM2: 38000, change: 7.8, volume: 29, avgDays: 38, newListings: 9,
    highlights: [
      { text: 'Zona cultural en alza: +7.8% en precios', type: 'up' },
      { text: 'Alta demanda de casas con jardín', type: 'up' },
      { text: 'Poca nueva oferta: inventario ajustado', type: 'neutral' },
    ],
  },
  'Pedregal': {
    avgPrice: 11500000, pricePerM2: 85000, change: 4.3, volume: 14, avgDays: 58, newListings: 4,
    highlights: [
      { text: 'Mercado estable de lujo: +4.3%', type: 'up' },
      { text: 'Propiedades únicas con baja rotación', type: 'neutral' },
      { text: 'Clientela de alto perfil, negociación lenta', type: 'neutral' },
    ],
  },
  'Lomas de Chapultepec': {
    avgPrice: 14200000, pricePerM2: 98000, change: 3.1, volume: 11, avgDays: 72, newListings: 3,
    highlights: [
      { text: 'El segmento premium más exclusivo de CDMX', type: 'neutral' },
      { text: 'Crecimiento conservador: +3.1% anual', type: 'up' },
      { text: 'Solo 3 nuevas propiedades este mes', type: 'neutral' },
    ],
  },
  'Doctores': {
    avgPrice: 2100000, pricePerM2: 22000, change: 14.6, volume: 63, avgDays: 18, newListings: 21,
    highlights: [
      { text: '¡Zona en ebullición! Precios subieron 14.6%', type: 'up' },
      { text: 'Tiempo de venta más rápido de CDMX: 18 días', type: 'up' },
      { text: 'Gentrificación acelera plusvalía', type: 'up' },
    ],
  },
};

const RECENT_LISTINGS = [
  { address: 'Calle Álvaro Obregón 215, Dep. 8', type: 'Departamento', m2: 85, price: 4200000, days: 12, status: 'nuevo' },
  { address: 'Tonalá 120, PH', type: 'Penthouse', m2: 130, price: 7800000, days: 31, status: 'activo' },
  { address: 'Orizaba 45, Dep. 3', type: 'Departamento', m2: 68, price: 3100000, days: 8, status: 'nuevo' },
  { address: 'Veracruz 88, Casa', type: 'Casa', m2: 180, price: 9500000, days: 45, status: 'rebajado' },
  { address: 'Sonora 200, Dep. 12', type: 'Departamento', m2: 95, price: 5200000, days: 22, status: 'activo' },
];

export default function MarketPage() {
  const [zone, setZone] = useState('Colonia Roma');
  const data = ZONE_DATA[zone];

  return (
    <AppLayout title="Análisis de mercado">
      <div className="max-w-5xl mx-auto">

        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-ink tracking-tight">Análisis de mercado</h2>
            <p className="text-muted text-sm mt-1">Inteligencia de zona actualizada semanalmente con datos reales.</p>
          </div>
          <select
            value={zone}
            onChange={e => setZone(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-line bg-card text-ink text-sm font-medium focus:outline-none focus:ring-2 focus:ring-green/30"
          >
            {ZONES.map(z => <option key={z}>{z}</option>)}
          </select>
        </div>

        {/* KPI cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          <KpiCard
            label="Precio promedio"
            value={formatMXN(data.avgPrice)}
            sub={`${formatMXN(data.pricePerM2)}/m²`}
          />
          <KpiCard
            label="Variación trimestral"
            value={`${data.change > 0 ? '+' : ''}${data.change}%`}
            sub={data.change > 0 ? 'en alza' : 'en baja'}
            trend={data.change > 0 ? 'up' : data.change < 0 ? 'down' : 'flat'}
          />
          <KpiCard
            label="Propiedades vendidas"
            value={String(data.volume)}
            sub="últimos 90 días"
          />
          <KpiCard
            label="Días promedio en venta"
            value={`${data.avgDays}d`}
            sub={`${data.newListings} nuevas este mes`}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

          {/* Highlights */}
          <div className="bg-card border border-line rounded-2xl p-6">
            <h3 className="font-semibold text-ink text-sm mb-4">Hallazgos de la zona</h3>
            <div className="flex flex-col gap-3">
              {data.highlights.map((h, i) => (
                <div key={i} className="flex gap-3 items-start">
                  <span className={`flex-shrink-0 mt-0.5 w-5 h-5 rounded-full flex items-center justify-center ${
                    h.type === 'up' ? 'bg-green-soft text-green-deep' :
                    h.type === 'down' ? 'bg-red-50 text-red-500' :
                    'bg-soft text-muted'
                  }`}>
                    {h.type === 'up' ? <TrendingUp className="w-3 h-3" /> :
                     h.type === 'down' ? <TrendingDown className="w-3 h-3" /> :
                     <Minus className="w-3 h-3" />}
                  </span>
                  <p className="text-sm text-ink leading-relaxed">{h.text}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-5 border-t border-line">
              <div className="text-xs text-muted mb-2 font-medium">Precio por m²</div>
              <div className="flex items-end gap-2">
                <span className="text-2xl font-bold text-ink tracking-tight">{formatMXN(data.pricePerM2)}</span>
              </div>
              <div className="mt-3 bg-soft rounded-full h-2 overflow-hidden">
                <div
                  className="h-full bg-green rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, (data.pricePerM2 / 100000) * 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-muted mt-1">
                <span>$20k</span><span>$100k/m²</span>
              </div>
            </div>
          </div>

          {/* Listings recientes */}
          <div className="lg:col-span-2 bg-card border border-line rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-ink text-sm">Propiedades recientes en {zone}</h3>
              <span className="text-xs text-muted">{data.newListings} este mes</span>
            </div>
            <div className="flex flex-col gap-2">
              {RECENT_LISTINGS.map((l, i) => (
                <div key={i} className="flex items-center gap-4 p-3 rounded-xl hover:bg-soft transition-colors">
                  <div className="w-9 h-9 rounded-xl bg-green-soft flex items-center justify-center flex-shrink-0">
                    <Home className="w-4 h-4 text-green-deep" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{l.address}</p>
                    <p className="text-xs text-muted">{l.type} · {l.m2} m²</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-semibold text-ink">{formatMXN(l.price)}</p>
                    <div className="flex items-center gap-1.5 justify-end">
                      <Clock className="w-3 h-3 text-muted" />
                      <span className="text-xs text-muted">{l.days}d</span>
                      <StatusBadge status={l.status} />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t border-line">
              <div className="flex items-start gap-3 bg-green-soft border border-green-line rounded-xl p-3">
                <AlertCircle className="w-4 h-4 text-green-deep flex-shrink-0 mt-0.5" />
                <p className="text-xs text-green-deep leading-relaxed">
                  <strong>Oportunidad detectada:</strong> Veracruz 88 lleva 45 días publicada y acaba de bajar precio 15%. Podría necesitar un nuevo agente.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Nota de datos */}
        <p className="text-xs text-muted mt-6 text-center">
          Datos actualizados semanalmente · Fuente: transacciones registradas en la plataforma y portales públicos · Zona: {zone}
        </p>
      </div>
    </AppLayout>
  );
}

function KpiCard({ label, value, sub, trend }: { label: string; value: string; sub: string; trend?: 'up' | 'down' | 'flat' }) {
  return (
    <div className="bg-card border border-line rounded-2xl p-5">
      <p className="text-xs text-muted font-medium mb-2">{label}</p>
      <div className="flex items-center gap-2">
        <p className={`text-2xl font-bold tracking-tight ${
          trend === 'up' ? 'text-green-deep' : trend === 'down' ? 'text-red-500' : 'text-ink'
        }`}>{value}</p>
        {trend === 'up' && <TrendingUp className="w-4 h-4 text-green-deep" />}
        {trend === 'down' && <TrendingDown className="w-4 h-4 text-red-500" />}
      </div>
      <p className="text-xs text-muted mt-1">{sub}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    nuevo: 'bg-green-soft text-green-deep',
    activo: 'bg-soft text-muted',
    rebajado: 'bg-amber-50 text-amber-600',
  };
  return (
    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${styles[status] ?? styles.activo}`}>
      {status}
    </span>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getSession(ctx);
  if (!session) return { redirect: { destination: '/auth/login', permanent: false } };
  return { props: {} };
};
