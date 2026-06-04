import { GetServerSideProps } from 'next';
import { getSession } from 'next-auth/react';
import { useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { ArrowLeftRight, User, Home, Star, ChevronRight, Sparkles } from 'lucide-react';
import { formatMXN } from '@/lib/utils';

interface MockLead {
  id: string;
  name: string;
  budget: number;
  zones: string[];
  bedrooms: number;
  notes: string;
  score: number;
}

interface MockProperty {
  id: string;
  address: string;
  zone: string;
  type: string;
  price: number;
  m2: number;
  bedrooms: number;
  baths: number;
}

interface Match {
  lead: MockLead;
  property: MockProperty;
  score: number;
  reasons: string[];
}

const MOCK_LEADS: MockLead[] = [
  { id: 'l1', name: 'Carlos Ruiz', budget: 5000000, zones: ['Colonia Roma', 'Condesa'], bedrooms: 2, notes: 'Trabaja en Reforma, busca zona caminable, tiene 2 hijos. Pre-aprobado por BBVA.', score: 87 },
  { id: 'l2', name: 'Ana Mendoza', budget: 8500000, zones: ['Polanco', 'Lomas de Chapultepec'], bedrooms: 3, notes: 'Ejecutiva corporativa, necesita estudio, busca amenidades premium.', score: 72 },
  { id: 'l3', name: 'Luis Silva', budget: 2800000, zones: ['Narvarte', 'Del Valle', 'Doctores'], bedrooms: 2, notes: 'Joven profesionista, primera compra, necesita estacionamiento.', score: 64 },
  { id: 'l4', name: 'Roberto Castro', budget: 6500000, zones: ['Condesa', 'Coyoacán'], bedrooms: 3, notes: 'Familia con mascotas, quiere jardín o terraza amplia.', score: 91 },
];

const MOCK_PROPERTIES: MockProperty[] = [
  { id: 'p1', address: 'Orizaba 215, Dep. 8', zone: 'Colonia Roma', type: 'Departamento', price: 4750000, m2: 92, bedrooms: 2, baths: 2 },
  { id: 'p2', address: 'Amsterdam 88, PH', zone: 'Condesa', type: 'Penthouse', price: 7900000, m2: 145, bedrooms: 3, baths: 3 },
  { id: 'p3', address: 'Tonalá 120, Dep. 3', zone: 'Colonia Roma', type: 'Departamento', price: 3100000, m2: 68, bedrooms: 2, baths: 1 },
  { id: 'p4', address: 'Michoacán 56, Casa', zone: 'Condesa', type: 'Casa', price: 6200000, m2: 210, bedrooms: 3, baths: 3 },
  { id: 'p5', address: 'Insurgentes Sur 1200', zone: 'Del Valle', type: 'Departamento', price: 2750000, m2: 72, bedrooms: 2, baths: 2 },
];

const MATCHES: Match[] = [
  {
    lead: MOCK_LEADS[0],
    property: MOCK_PROPERTIES[0],
    score: 94,
    reasons: ['Zona caminable a Reforma (12 min)', 'Presupuesto ideal: $250k bajo el tope', 'Colegio a 400m para sus hijos', '2 recámaras solicitadas'],
  },
  {
    lead: MOCK_LEADS[3],
    property: MOCK_PROPERTIES[3],
    score: 91,
    reasons: ['Casa con terraza de 35m²: ideal para mascotas', 'Zona pet-friendly', '3 recámaras, familia grande', 'Precio 5% bajo su presupuesto'],
  },
  {
    lead: MOCK_LEADS[1],
    property: MOCK_PROPERTIES[1],
    score: 87,
    reasons: ['PH premium en Condesa', 'Estudio independiente disponible', 'Precio dentro del rango', 'Amenidades de lujo: terraza, gimnasio'],
  },
  {
    lead: MOCK_LEADS[2],
    property: MOCK_PROPERTIES[4],
    score: 82,
    reasons: ['Zona asequible: Narvarte/Del Valle', '2 estacionamientos incluidos', 'Precio $50k bajo su tope', 'Muy bien conectado por metro'],
  },
];

export default function MatchingPage() {
  const [activeMatch, setActiveMatch] = useState<Match | null>(MATCHES[0]);
  const [view, setView] = useState<'matches' | 'leads' | 'props'>('matches');

  return (
    <AppLayout title="Matching IA">
      <div className="max-w-5xl mx-auto">

        <div className="mb-6">
          <h2 className="text-2xl font-bold text-ink tracking-tight">Matching inteligente</h2>
          <p className="text-muted text-sm mt-1">La IA cruza tus leads con tu inventario y detecta los pares perfectos.</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-soft p-1 rounded-xl border border-line mb-6 w-fit">
          {(['matches', 'leads', 'props'] as const).map(t => (
            <button
              key={t}
              onClick={() => setView(t)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                view === t ? 'bg-card text-ink shadow-sm border border-line' : 'text-muted hover:text-ink'
              }`}
            >
              {t === 'matches' ? `Matches (${MATCHES.length})` : t === 'leads' ? `Leads (${MOCK_LEADS.length})` : `Propiedades (${MOCK_PROPERTIES.length})`}
            </button>
          ))}
        </div>

        {view === 'matches' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">

            {/* Lista de matches */}
            <div className="lg:col-span-2 flex flex-col gap-3">
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="w-4 h-4 text-green-deep" />
                <span className="text-sm font-semibold text-ink">{MATCHES.length} matches detectados</span>
              </div>
              {MATCHES.map(m => (
                <button
                  key={`${m.lead.id}-${m.property.id}`}
                  onClick={() => setActiveMatch(m)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all ${
                    activeMatch === m
                      ? 'border-green bg-green-soft'
                      : 'border-line bg-card hover:border-green-line'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <ScoreBadge score={m.score} />
                    <span className="text-xs text-muted">compatibilidad</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <User className="w-3.5 h-3.5 text-muted flex-shrink-0" />
                    <span className="font-medium text-ink truncate">{m.lead.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm mt-1">
                    <Home className="w-3.5 h-3.5 text-muted flex-shrink-0" />
                    <span className="text-muted truncate">{m.property.address}</span>
                  </div>
                </button>
              ))}
            </div>

            {/* Detalle del match */}
            {activeMatch && (
              <div className="lg:col-span-3 flex flex-col gap-4">
                <div className="bg-card border border-line rounded-2xl p-6">
                  <div className="flex items-center gap-3 mb-5">
                    <ArrowLeftRight className="w-5 h-5 text-green-deep" />
                    <h3 className="font-semibold text-ink">Por qué son un match perfecto</h3>
                    <ScoreBadge score={activeMatch.score} large />
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-5">
                    <div className="bg-soft rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <User className="w-3.5 h-3.5 text-muted" />
                        <span className="text-xs font-medium text-muted uppercase tracking-wide">Lead</span>
                      </div>
                      <p className="text-sm font-semibold text-ink">{activeMatch.lead.name}</p>
                      <p className="text-xs text-muted mt-1">{formatMXN(activeMatch.lead.budget)} presupuesto</p>
                      <p className="text-xs text-muted">{activeMatch.lead.zones.join(' · ')}</p>
                      <p className="text-xs text-muted mt-2 leading-relaxed">{activeMatch.lead.notes}</p>
                    </div>
                    <div className="bg-soft rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Home className="w-3.5 h-3.5 text-muted" />
                        <span className="text-xs font-medium text-muted uppercase tracking-wide">Propiedad</span>
                      </div>
                      <p className="text-sm font-semibold text-ink">{activeMatch.property.address}</p>
                      <p className="text-xs text-muted mt-1">{formatMXN(activeMatch.property.price)}</p>
                      <p className="text-xs text-muted">{activeMatch.property.zone} · {activeMatch.property.m2}m²</p>
                      <p className="text-xs text-muted">{activeMatch.property.bedrooms} rec. · {activeMatch.property.baths} baños</p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {activeMatch.reasons.map((r, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <span className="w-5 h-5 rounded-full bg-green-soft border border-green-line flex items-center justify-center flex-shrink-0">
                          <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                            <path d="M2 6 L5 9 L10 3" stroke="var(--green-deep)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <p className="text-sm text-ink">{r}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button className="flex items-center justify-center gap-2 px-4 py-3 bg-green text-white rounded-xl text-sm font-semibold hover:bg-green-deep transition-colors">
                    Contactar lead
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button className="flex items-center justify-center gap-2 px-4 py-3 bg-card border border-line text-ink rounded-xl text-sm font-semibold hover:bg-soft transition-colors">
                    Ver propiedad
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {view === 'leads' && (
          <div className="flex flex-col gap-3">
            {MOCK_LEADS.map(lead => (
              <div key={lead.id} className="bg-card border border-line rounded-2xl p-5 flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-green-soft flex items-center justify-center flex-shrink-0">
                  <User className="w-5 h-5 text-green-deep" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-sm font-semibold text-ink">{lead.name}</p>
                    <ScoreBadge score={lead.score} />
                  </div>
                  <p className="text-xs text-muted mb-1">{formatMXN(lead.budget)} · {lead.zones.join(', ')} · {lead.bedrooms} rec.</p>
                  <p className="text-xs text-muted leading-relaxed">{lead.notes}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs text-muted mb-1">Matches IA</p>
                  <p className="text-sm font-bold text-green-deep">
                    {MATCHES.filter(m => m.lead.id === lead.id).length}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {view === 'props' && (
          <div className="flex flex-col gap-3">
            {MOCK_PROPERTIES.map(prop => (
              <div key={prop.id} className="bg-card border border-line rounded-2xl p-5 flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-green-soft flex items-center justify-center flex-shrink-0">
                  <Home className="w-5 h-5 text-green-deep" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-ink mb-1">{prop.address}</p>
                  <p className="text-xs text-muted">{prop.type} · {prop.zone} · {prop.m2}m² · {prop.bedrooms} rec.</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-semibold text-ink">{formatMXN(prop.price)}</p>
                  <p className="text-xs text-muted mt-0.5">
                    {MATCHES.filter(m => m.property.id === prop.id).length} leads compatibles
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

function ScoreBadge({ score, large }: { score: number; large?: boolean }) {
  const color = score >= 90 ? 'bg-green text-white' : score >= 75 ? 'bg-green-soft text-green-deep border border-green-line' : 'bg-soft text-muted border border-line';
  return (
    <span className={`${large ? 'text-base px-3 py-1' : 'text-xs px-2 py-0.5'} font-bold rounded-full ${color}`}>
      {score}%
    </span>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getSession(ctx);
  if (!session) return { redirect: { destination: '/auth/login', permanent: false } };
  return { props: {} };
};
