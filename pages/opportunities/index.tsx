import { GetServerSideProps } from 'next';
import { getSession } from 'next-auth/react';
import { useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Zap, TrendingDown, Clock, MapPin, Phone, Bell, BellOff } from 'lucide-react';
import { formatMXN } from '@/lib/utils';

type OpportunityType = 'price_drop' | 'long_listed' | 'new_zone' | 'owner_contact';

interface Opportunity {
  id: string;
  type: OpportunityType;
  address: string;
  zone: string;
  propType: string;
  m2: number;
  originalPrice: number;
  currentPrice: number;
  daysListed: number;
  drops: number;
  reason: string;
  alert: string;
  saved: boolean;
}

const MOCK_OPPS: Opportunity[] = [
  {
    id: 'o1', type: 'price_drop',
    address: 'Veracruz 88, Casa', zone: 'Colonia Roma', propType: 'Casa', m2: 220,
    originalPrice: 11200000, currentPrice: 9520000, daysListed: 92, drops: 2,
    reason: 'Bajó precio por segunda vez. Lleva 92 días publicada.',
    alert: 'Alta probabilidad de que el dueño necesite un nuevo agente.',
    saved: false,
  },
  {
    id: 'o2', type: 'long_listed',
    address: 'Insurgentes Sur 3500, Dep. 14', zone: 'Del Valle', propType: 'Departamento', m2: 95,
    originalPrice: 4800000, currentPrice: 4200000, daysListed: 78, drops: 1,
    reason: 'Sin cambios en 45 días tras la primera baja de precio.',
    alert: 'El agente actual puede estar desatendido. Oportunidad de captación.',
    saved: true,
  },
  {
    id: 'o3', type: 'price_drop',
    address: 'Ámsterdam 56, PH', zone: 'Condesa', propType: 'Penthouse', m2: 180,
    originalPrice: 14500000, currentPrice: 11600000, daysListed: 110, drops: 3,
    reason: 'Tercera baja de precio. Sobreoferta en la zona.',
    alert: 'El dueño puede estar ansioso por vender. Negociación favorable.',
    saved: false,
  },
  {
    id: 'o4', type: 'new_zone',
    address: 'Tonalá 220, Dep. 6', zone: 'Colonia Roma', propType: 'Departamento', m2: 78,
    originalPrice: 3900000, currentPrice: 3650000, daysListed: 65, drops: 1,
    reason: 'Primera bajada de precio en zona de alta demanda.',
    alert: 'Zona en alza + baja de precio = oportunidad real para comprador.',
    saved: false,
  },
  {
    id: 'o5', type: 'owner_contact',
    address: 'Michoacán 120, Casa', zone: 'Condesa', propType: 'Casa', m2: 280,
    originalPrice: 18000000, currentPrice: 15300000, daysListed: 145, drops: 3,
    reason: '145 días publicada con tres bajas de precio.',
    alert: 'Sin agente activo visible. Contacto directo con el dueño posible.',
    saved: false,
  },
];

const TYPE_LABELS: Record<OpportunityType, string> = {
  price_drop: 'Baja de precio',
  long_listed: 'Mucho tiempo publicada',
  new_zone: 'Zona en alza',
  owner_contact: 'Contacto directo',
};

export default function OpportunitiesPage() {
  const [opps, setOpps] = useState<Opportunity[]>(MOCK_OPPS);
  const [filter, setFilter] = useState<OpportunityType | 'all'>('all');

  const filtered = filter === 'all' ? opps : opps.filter(o => o.type === filter);

  function toggleSave(id: string) {
    setOpps(prev => prev.map(o => o.id === id ? { ...o, saved: !o.saved } : o));
  }

  return (
    <AppLayout title="Oportunidades">
      <div className="max-w-5xl mx-auto">

        <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-ink tracking-tight">Detección de oportunidades</h2>
            <p className="text-muted text-sm mt-1">La IA monitorea el mercado y te alerta cuando aparece una oportunidad.</p>
          </div>
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-green-deep" />
            <span className="text-sm font-semibold text-green-deep">{opps.length} alertas activas</span>
          </div>
        </div>

        {/* Filters */}
        <div className="flex gap-2 flex-wrap mb-6">
          {(['all', 'price_drop', 'long_listed', 'new_zone', 'owner_contact'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors border ${
                filter === f
                  ? 'bg-green text-white border-green'
                  : 'bg-card text-muted border-line hover:text-ink hover:border-green-line'
              }`}
            >
              {f === 'all' ? `Todas (${opps.length})` : TYPE_LABELS[f]}
            </button>
          ))}
        </div>

        {/* Opportunity cards */}
        <div className="flex flex-col gap-4">
          {filtered.map(opp => {
            const drop = Math.round(((opp.originalPrice - opp.currentPrice) / opp.originalPrice) * 100);
            return (
              <div key={opp.id} className="bg-card border border-line rounded-2xl overflow-hidden hover:border-green-line transition-colors">
                <div className="p-5">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center flex-shrink-0">
                      <TrendingDown className="w-5 h-5 text-amber-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <p className="text-sm font-semibold text-ink">{opp.address}</p>
                        <span className="text-xs px-2 py-0.5 bg-amber-50 text-amber-700 rounded-full font-medium border border-amber-200">
                          {TYPE_LABELS[opp.type]}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted mb-3 flex-wrap">
                        <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{opp.zone}</span>
                        <span>{opp.propType} · {opp.m2}m²</span>
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{opp.daysListed} días publicada</span>
                      </div>

                      {/* Price info */}
                      <div className="flex items-center gap-4 mb-3">
                        <div>
                          <p className="text-xs text-muted">Precio original</p>
                          <p className="text-sm text-muted line-through">{formatMXN(opp.originalPrice)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted">Precio actual</p>
                          <p className="text-base font-bold text-ink">{formatMXN(opp.currentPrice)}</p>
                        </div>
                        <div className="ml-auto">
                          <span className="text-lg font-bold text-amber-600">−{drop}%</span>
                          <p className="text-xs text-muted text-right">{opp.drops} {opp.drops === 1 ? 'baja' : 'bajas'}</p>
                        </div>
                      </div>

                      {/* Alert */}
                      <div className="bg-green-soft border border-green-line rounded-xl p-3">
                        <p className="text-xs font-semibold text-green-deep mb-0.5">Alerta ValorAI</p>
                        <p className="text-xs text-green-deep">{opp.alert}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-line flex items-center gap-3 px-5 py-3">
                  <button className="flex items-center gap-2 px-4 py-2 bg-green text-white rounded-lg text-xs font-semibold hover:bg-green-deep transition-colors">
                    <Phone className="w-3.5 h-3.5" />
                    Contactar dueño
                  </button>
                  <button className="flex items-center gap-2 px-4 py-2 bg-card border border-line text-ink rounded-lg text-xs font-semibold hover:bg-soft transition-colors">
                    Ver en portales
                  </button>
                  <button
                    onClick={() => toggleSave(opp.id)}
                    className="ml-auto flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-muted hover:text-ink transition-colors"
                  >
                    {opp.saved ? (
                      <><Bell className="w-3.5 h-3.5 text-green-deep" /><span className="text-green-deep">Guardada</span></>
                    ) : (
                      <><BellOff className="w-3.5 h-3.5" />Guardar alerta</>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-muted text-center mt-6">
          Actualizadas diariamente · Datos de portales inmobiliarios y transacciones de la plataforma
        </p>
      </div>
    </AppLayout>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getSession(ctx);
  if (!session) return { redirect: { destination: '/auth/login', permanent: false } };
  return { props: {} };
};
