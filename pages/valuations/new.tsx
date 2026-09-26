/**
 * /valuations/new
 * Formulario para crear una nueva valuación con IA.
 * Flujo: llenar form → POST /api/valuations → POST /api/valuations/[id]/estimate → redirect a /valuations/[id]
 */
import { useState, FormEvent, useCallback, ComponentType } from 'react';
import { useRouter } from 'next/router';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import type { GetServerSideProps } from 'next';
import AppLayout from '@/components/layout/AppLayout';
import Input from '@/components/ui/Input';
import NumberStepper from '@/components/ui/NumberStepper';
import Button from '@/components/ui/Button';
import PlacesAutocomplete from '@/components/ui/PlacesAutocomplete';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { Tag, Key, Sparkles, Home, Building2, Store, Map, Building } from 'lucide-react';
import type { PropertyType, PropertyCondition, OperationType } from '@/lib/types';

// ─── Opciones de formulario ───────────────────────────────────────────────────
const PROPERTY_TYPES: { value: PropertyType; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { value: 'casa',     label: 'Casa',         icon: Home },
  { value: 'depto',    label: 'Departamento', icon: Building2 },
  { value: 'local',    label: 'Local',        icon: Store },
  { value: 'terreno',  label: 'Terreno',      icon: Map },
  { value: 'oficina',  label: 'Oficina',      icon: Building },
];

const CONDITIONS: { value: PropertyCondition; label: string }[] = [
  { value: 'nuevo',     label: 'Nuevo / En construcción' },
  { value: 'excelente', label: 'Excelente' },
  { value: 'bueno',     label: 'Bueno' },
  { value: 'regular',   label: 'Regular' },
  { value: 'malo',      label: 'Necesita remodelación' },
];

const AMENITIES_OPTIONS = [
  'Alberca', 'Gimnasio', 'Roof garden', 'Jardín', 'Bodega',
  'Cuarto de servicio', 'Seguridad 24h', 'Elevador', 'Terraza', 'Vista al mar',
];

const MX_STATES = [
  'CDMX', 'Jalisco', 'Nuevo León', 'Estado de México', 'Puebla',
  'Querétaro', 'Guanajuato', 'Yucatán', 'Veracruz', 'Quintana Roo',
  'Baja California', 'Sonora', 'Chihuahua', 'Coahuila', 'Tamaulipas',
  'Otro',
];

interface FormState {
  operation_type: OperationType;
  address: string;
  city: string;
  state: string;
  property_type: PropertyType;
  sqm_total: string;
  sqm_built: string;
  bedrooms: string;
  bathrooms: string;
  parking: string;
  age_years: string;
  condition: PropertyCondition;
  amenities: string[];
  notes: string;
}

const INITIAL: FormState = {
  operation_type: 'venta',
  address: '',
  city: '',
  state: 'CDMX',
  property_type: 'casa',
  sqm_total: '',
  sqm_built: '',
  bedrooms: '',
  bathrooms: '',
  parking: '0',
  age_years: '',
  condition: 'bueno',
  amenities: [],
  notes: '',
};

export default function NewValuationPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const [form, setForm] = useState<FormState>(INITIAL);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState | 'general', string>>>({});
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'form' | 'estimating'>('form');

  function set(field: keyof FormState, value: string | string[]) {
    setForm(prev => ({ ...prev, [field]: value }));
    setErrors(prev => ({ ...prev, [field]: undefined }));
  }

  // Cuando Google Places devuelve una dirección completa, auto-rellena campos
  const handlePlaceSelect = useCallback((result: { address: string; city: string; state: string }) => {
    setForm(prev => ({
      ...prev,
      address: result.address,
      city: result.city || prev.city,
      state: result.state || prev.state,
    }));
    setErrors(prev => ({ ...prev, address: undefined, city: undefined }));
  }, []);

  function toggleAmenity(name: string) {
    const current = form.amenities;
    set('amenities', current.includes(name)
      ? current.filter(a => a !== name)
      : [...current, name]
    );
  }

  function validate(): boolean {
    const errs: Partial<Record<keyof FormState | 'general', string>> = {};
    if (form.address.trim().length < 5) errs.address = t('Ingresa una dirección válida');
    if (!form.city.trim()) errs.city = t('Ciudad requerida');
    if (!form.sqm_total || Number(form.sqm_total) <= 0) errs.sqm_total = t('m² requeridos');
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setStep('estimating');

    try {
      // 1. Crear valuación draft
      const createRes = await fetch('/api/valuations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation_type: form.operation_type,
          address:       form.address.trim(),
          city:          form.city.trim(),
          state:         form.state,
          property_type: form.property_type,
          sqm_total:     Number(form.sqm_total),
          sqm_built:     form.sqm_built ? Number(form.sqm_built) : null,
          bedrooms:      form.bedrooms ? Number(form.bedrooms) : null,
          bathrooms:     form.bathrooms ? Number(form.bathrooms) : null,
          parking:       Number(form.parking) || 0,
          age_years:     form.age_years ? Number(form.age_years) : null,
          condition:     form.condition,
          amenities:     form.amenities,
          notes:         form.notes.trim() || null,
        }),
      });

      const createData = await createRes.json();
      if (!createRes.ok) throw new Error(createData.error ?? t('Error al crear valuación'));

      const valuationId: string = createData.data.id;

      // 2. Llamar a la IA para generar estimación
      const estimateRes = await fetch(`/api/valuations/${valuationId}/estimate`, {
        method: 'POST',
      });

      const estimateData = await estimateRes.json();
      if (!estimateRes.ok) throw new Error(estimateData.error ?? t('Error al generar valuación'));

      // 3. Redirigir al resultado
      router.push(`/valuations/${valuationId}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('Error desconocido');
      setErrors({ general: msg });
      setStep('form');
      setLoading(false);
    }
  }

  // ─── Pantalla de "estimando" ────────────────────────────────────────────────
  if (step === 'estimating') {
    return (
      <AppLayout title={t('Generando valuación…')}>
        <div className="max-w-lg mx-auto flex flex-col items-center justify-center py-24 text-center">
          <div className="w-16 h-16 rounded-2xl bg-green-soft flex items-center justify-center mb-6">
            <Sparkles className="w-8 h-8 text-green-deep" />
          </div>
          <h2 className="text-xl font-bold text-ink mb-3">
            {form.operation_type === 'renta' ? t('Calculando precio de renta…') : t('Analizando propiedad…')}
          </h2>
          <p className="text-muted text-sm mb-8 max-w-xs">
            {form.operation_type === 'renta'
              ? t('Nuestra IA analiza el mercado de rentas en tu zona y estima el precio mensual óptimo.')
              : t('Nuestra IA está procesando los datos y calculando el valor de mercado. Esto toma unos segundos.')}
          </p>
          <div className="flex gap-1.5">
            {[0, 1, 2].map(i => (
              <div
                key={i}
                className="w-2 h-2 rounded-full bg-green animate-bounce"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>
        </div>
      </AppLayout>
    );
  }

  const isRenta = form.operation_type === 'renta';

  // ─── Formulario ─────────────────────────────────────────────────────────────
  return (
    <AppLayout title={t('Nueva valuación')}>
      <div className="max-w-2xl mx-auto">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-ink tracking-tight">{t('Nueva valuación')}</h2>
          <p className="text-muted text-sm mt-1">
            {t('Ingresa los datos de la propiedad y ValorAI calculará su valor de mercado con IA.')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">

          {/* ── Selector de operación: Venta / Renta ─────────────────── */}
          <div className="bg-card border border-line rounded-2xl p-6">
            <p className="text-sm font-semibold text-ink mb-4">{t('Tipo de operación')}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {([
                { value: 'venta', icon: Tag, label: 'Venta', desc: 'Calcula precio de venta de mercado' },
                { value: 'renta', icon: Key, label: 'Renta',  desc: 'Calcula precio mensual de arrendamiento' },
              ] as const).map(op => (
                <button
                  key={op.value}
                  type="button"
                  onClick={() => set('operation_type', op.value)}
                  className={cn(
                    'flex flex-col items-start gap-1 p-4 rounded-xl border text-left transition-all',
                    form.operation_type === op.value
                      ? 'border-green bg-green-soft ring-1 ring-green/30'
                      : 'border-line bg-soft hover:border-muted'
                  )}
                >
                  <div className="flex items-center gap-2">
                    <op.icon className={cn('w-5 h-5', form.operation_type === op.value ? 'text-green-deep' : 'text-muted')} />
                    <span className={cn(
                      'text-sm font-semibold',
                      form.operation_type === op.value ? 'text-green-deep' : 'text-ink'
                    )}>
                      {t(op.label)}
                    </span>
                    {form.operation_type === op.value && (
                      <span className="ml-auto text-xs font-bold text-green">✓</span>
                    )}
                  </div>
                  <p className="text-xs text-muted leading-snug">{t(op.desc)}</p>
                </button>
              ))}
            </div>
          </div>

          {/* ── Sección: Ubicación ───────────────────────────────────────── */}
          <Section title={t('Ubicación')}>
            <PlacesAutocomplete
              label={t('Dirección')}
              value={form.address}
              onChange={v => set('address', v)}
              onPlaceSelect={handlePlaceSelect}
              error={errors.address}
              placeholder={t('Ej. Av. Vallarta 3233, Col. Chapalita, Guadalajara')}
              required
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input
                label={t('Ciudad')}
                type="text"
                placeholder={t('Ej. Ciudad de México')}
                value={form.city}
                onChange={e => set('city', e.target.value)}
                error={errors.city}
                required
              />
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-ink">{t('Estado')}</label>
                <select
                  value={form.state}
                  onChange={e => set('state', e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border border-line bg-card text-ink text-sm outline-none focus:border-line-strong focus:ring-2 focus:ring-line transition-colors"
                >
                  {MX_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
          </Section>

          {/* ── Sección: Tipo de propiedad ───────────────────────────────── */}
          <Section title={t('Tipo de propiedad')}>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {PROPERTY_TYPES.map(pt => (
                <button
                  key={pt.value}
                  type="button"
                  onClick={() => set('property_type', pt.value)}
                  className={cn(
                    'flex flex-col items-center gap-1.5 p-3 rounded-xl border text-sm font-medium transition-all',
                    form.property_type === pt.value
                      ? 'border-green bg-green-soft text-green-deep'
                      : 'border-line bg-card text-muted hover:border-muted hover:text-ink'
                  )}
                >
                  <pt.icon className="w-5 h-5" />
                  <span>{t(pt.label)}</span>
                </button>
              ))}
            </div>
          </Section>

          {/* ── Sección: Medidas ─────────────────────────────────────────── */}
          <Section title={t('Medidas y características')}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input
                label={t('Superficie total (m²) *')}
                type="number"
                placeholder="120"
                min="1"
                value={form.sqm_total}
                onChange={e => set('sqm_total', e.target.value)}
                error={errors.sqm_total}
                required
              />
              <Input
                label={t('Superficie construida (m²)')}
                type="number"
                placeholder="95"
                min="1"
                value={form.sqm_built}
                onChange={e => set('sqm_built', e.target.value)}
                hint={t('Opcional')}
              />
            </div>

            {form.property_type !== 'terreno' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <NumberStepper
                  label={t('Recámaras')}
                  value={form.bedrooms}
                  onChange={v => set('bedrooms', v)}
                  min={0}
                  max={20}
                />
                <NumberStepper
                  label={t('Baños')}
                  value={form.bathrooms}
                  onChange={v => set('bathrooms', v)}
                  min={0}
                  max={20}
                  step={0.5}
                />
                <NumberStepper
                  label={t('Estacionamientos')}
                  value={form.parking}
                  onChange={v => set('parking', v)}
                  min={0}
                  max={20}
                />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <NumberStepper
                label={t('Antigüedad (años)')}
                value={form.age_years}
                onChange={v => set('age_years', v)}
                min={0}
                max={200}
                hint={t('0 = nuevo')}
              />
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-ink">{t('Condición')}</label>
                <select
                  value={form.condition}
                  onChange={e => set('condition', e.target.value as PropertyCondition)}
                  className="w-full px-4 py-3 rounded-lg border border-line bg-card text-ink text-sm outline-none focus:border-line-strong focus:ring-2 focus:ring-line transition-colors"
                >
                  {CONDITIONS.map(c => <option key={c.value} value={c.value}>{t(c.label)}</option>)}
                </select>
              </div>
            </div>
          </Section>

          {/* ── Sección: Amenidades ──────────────────────────────────────── */}
          {form.property_type !== 'terreno' && (
            <Section title={t('Amenidades')}>
              <div className="flex flex-wrap gap-2">
                {AMENITIES_OPTIONS.map(a => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => toggleAmenity(a)}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-sm font-medium border transition-all',
                      form.amenities.includes(a)
                        ? 'bg-ink text-card border-ink'
                        : 'bg-card text-muted border-line hover:border-muted hover:text-ink'
                    )}
                  >
                    {t(a)}
                  </button>
                ))}
              </div>
            </Section>
          )}

          {/* ── Sección: Notas ───────────────────────────────────────────── */}
          <Section title={t('Notas adicionales (opcional)')}>
            <div className="flex flex-col gap-1.5">
              <textarea
                placeholder={t('Ej. Propiedad con vista a parque, zona de alta plusvalía, cerca de metro...')}
                value={form.notes}
                onChange={e => set('notes', e.target.value)}
                rows={3}
                maxLength={2000}
                className="w-full px-4 py-3 rounded-lg border border-line bg-card text-ink text-sm outline-none placeholder:text-muted focus:border-line-strong focus:ring-2 focus:ring-line resize-none transition-colors"
              />
              <p className="text-xs text-muted">{form.notes.length}/2000</p>
            </div>
          </Section>

          {/* ── Error general ────────────────────────────────────────────── */}
          {errors.general && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
              {errors.general}
            </div>
          )}

          {/* ── Submit ───────────────────────────────────────────────────── */}
          <div className="flex items-center gap-4 pb-8">
            <Button type="submit" loading={loading} className="px-8">
              {isRenta ? t('Calcular precio de renta con IA') : t('Generar valuación con IA')}
            </Button>
            <button
              type="button"
              onClick={() => router.back()}
              className="text-sm text-muted hover:text-ink transition-colors"
            >
              {t('Cancelar')}
            </button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}

// ─── Componente auxiliar de sección ──────────────────────────────────────────
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-card border border-line rounded-2xl p-6">
      <h3 className="text-sm font-semibold text-ink mb-4">{title}</h3>
      <div className="flex flex-col gap-4">{children}</div>
    </div>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getServerSession(ctx.req, ctx.res, authOptions);
  if (!session) {
    return { redirect: { destination: '/auth/login', permanent: false } };
  }
  return { props: {} };
};
