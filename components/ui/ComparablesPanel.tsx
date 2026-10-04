/**
 * ComparablesPanel — propiedades comparables del mercado.
 *
 * Los comparables anclan la valuación IA a datos reales: al regenerar la
 * estimación, Gemini los usa como referencia principal de precio en lugar
 * de su conocimiento general de zonas.
 */
import { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, ExternalLink, Info } from 'lucide-react';
import Button from '@/components/ui/Button';
import ComparableSuggestions from '@/components/ui/ComparableSuggestions';
import { formatMXN } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import type { Comparable } from '@/lib/types';

interface Props {
  valuationId: string;
  isRenta: boolean;
  /** Notifica al padre cuántos comparables hay (para el hint de regenerar) */
  onCountChange?: (count: number) => void;
}

const MAX_COMPARABLES = 10;
const SOURCES = ['Inmuebles24', 'Lamudi', 'Propiedades.com', 'Venta propia', 'MLS local', 'Otro'];

const EMPTY_FORM = {
  address: '',
  source: SOURCES[0],
  url: '',
  price: '',
  sqm: '',
  bedrooms: '',
  bathrooms: '',
  notes: '',
};

export default function ComparablesPanel({ valuationId, isRenta, onCountChange }: Props) {
  const { t } = useTranslation();
  const [comps, setComps] = useState<Comparable[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const priceLabel = isRenta ? t('Renta mensual (MXN)') : t('Precio de venta (MXN)');

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/valuations/${valuationId}/comparables`);
      const json = await res.json();
      if (res.ok && Array.isArray(json.data)) {
        setComps(json.data);
        onCountChange?.(json.data.length);
      }
    } catch {
      /* silencioso — el panel no es crítico */
    } finally {
      setLoading(false);
    }
  }, [valuationId, onCountChange]);

  useEffect(() => { load(); }, [load]);

  function set(field: keyof typeof EMPTY_FORM, value: string) {
    setForm(f => ({ ...f, [field]: value }));
  }

  async function handleAdd() {
    setError(null);
    const price = Number(form.price.replace(/[,$\s]/g, ''));
    if (!form.address.trim() || form.address.trim().length < 3) {
      setError(t('Escribe la dirección o colonia del comparable.'));
      return;
    }
    if (!price || price <= 0) {
      setError(t('Escribe un precio válido.'));
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/valuations/${valuationId}/comparables`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: form.address.trim(),
          source: form.source || null,
          url: form.url.trim() || null,
          price,
          sqm: form.sqm ? Number(form.sqm) : null,
          bedrooms: form.bedrooms ? Number(form.bedrooms) : null,
          bathrooms: form.bathrooms ? Number(form.bathrooms) : null,
          notes: form.notes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? t('Error al guardar comparable'));
        return;
      }
      const next = [...comps, json.data];
      setComps(next);
      onCountChange?.(next.length);
      setForm(EMPTY_FORM);
      setShowForm(false);
    } catch {
      setError(t('Error de conexión. Intenta de nuevo.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(compId: string) {
    setRemoving(compId);
    try {
      const res = await fetch(
        `/api/valuations/${valuationId}/comparables?compId=${compId}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        const next = comps.filter(c => c.id !== compId);
        setComps(next);
        onCountChange?.(next.length);
      }
    } finally {
      setRemoving(null);
    }
  }

  return (
    <div className="bg-card border border-line rounded-2xl p-6 mb-4">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-1">
        <p className="text-xs font-semibold text-muted uppercase tracking-widest">
          {t('Comparables de mercado')}
        </p>
        {!showForm && (
          <div className="flex flex-wrap gap-2">
            <ComparableSuggestions
              valuationId={valuationId}
              isRenta={isRenta}
              slotsLeft={Math.max(0, MAX_COMPARABLES - comps.length)}
              onAdded={load}
            />
            <Button size="sm" variant="outline" onClick={() => setShowForm(true)}>
              <Plus className="w-4 h-4 mr-1" /> {t('Agregar')}
            </Button>
          </div>
        )}
      </div>
      <p className="text-xs text-muted mb-4 flex items-start gap-1.5">
        <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
        {t('Agrega propiedades similares en venta o vendidas recientemente. La IA las usará como ancla de precio al regenerar la valuación — mucho más preciso que estimar solo por zona.')}
      </p>

      {/* ── Lista ── */}
      {loading ? (
        <p className="text-sm text-muted py-2">{t('Cargando…')}</p>
      ) : comps.length === 0 && !showForm ? (
        <div className="border border-dashed border-line rounded-xl p-5 text-center">
          <p className="text-sm text-muted">
            {t('Sin comparables aún. Agrega 2-3 propiedades similares para una valuación más precisa.')}
          </p>
        </div>
      ) : (
        <div className="space-y-2 mb-3">
          {comps.map((c, i) => (
            <div
              key={c.id}
              className="flex items-start justify-between gap-3 bg-soft rounded-xl px-4 py-3 animate-fade-up"
              style={{ animationDelay: `${Math.min(i, 6) * 70}ms` }}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink truncate">{c.address}</p>
                <p className="text-xs text-muted mt-0.5">
                  {formatMXN(c.price)}{isRenta ? '/mes' : ''}
                  {c.sqm ? ` · ${c.sqm} m² · ${formatMXN(Math.round(c.price / c.sqm))}/m²` : ''}
                  {c.bedrooms != null ? ` · ${c.bedrooms} ${t('rec')}` : ''}
                  {c.source ? ` · ${c.source}` : ''}
                </p>
                {c.notes && <p className="text-xs text-muted mt-1 italic">{c.notes}</p>}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {c.url && (
                  <a
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted hover:text-green transition-colors"
                    title={t('Ver anuncio')}
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                <button
                  onClick={() => handleDelete(c.id)}
                  disabled={removing === c.id}
                  className="text-muted hover:text-red-600 transition-colors disabled:opacity-40"
                  title={t('Eliminar comparable')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Formulario ── */}
      {showForm && (
        <div className="border border-line rounded-xl p-4 mt-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="md:col-span-2">
              <label className="text-xs font-medium text-muted block mb-1">{t('Dirección o colonia *')}</label>
              <input
                value={form.address}
                onChange={e => set('address', e.target.value)}
                placeholder={t('Ej. Av. Coyoacán 1234, Del Valle')}
                className="w-full text-sm border border-line rounded-lg px-3 py-2 bg-card text-ink focus:outline-none focus:ring-1 focus:ring-line"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted block mb-1">{priceLabel} *</label>
              <input
                value={form.price}
                onChange={e => set('price', e.target.value)}
                placeholder={isRenta ? '18000' : '3500000'}
                inputMode="numeric"
                className="w-full text-sm border border-line rounded-lg px-3 py-2 bg-card text-ink focus:outline-none focus:ring-1 focus:ring-line"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted block mb-1">{t('m² construidos')}</label>
              <input
                value={form.sqm}
                onChange={e => set('sqm', e.target.value)}
                placeholder="120"
                inputMode="numeric"
                className="w-full text-sm border border-line rounded-lg px-3 py-2 bg-card text-ink focus:outline-none focus:ring-1 focus:ring-line"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted block mb-1">{t('Recámaras')}</label>
              <input
                value={form.bedrooms}
                onChange={e => set('bedrooms', e.target.value)}
                placeholder="3"
                inputMode="numeric"
                className="w-full text-sm border border-line rounded-lg px-3 py-2 bg-card text-ink focus:outline-none focus:ring-1 focus:ring-line"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted block mb-1">{t('Baños')}</label>
              <input
                value={form.bathrooms}
                onChange={e => set('bathrooms', e.target.value)}
                placeholder="2"
                inputMode="numeric"
                className="w-full text-sm border border-line rounded-lg px-3 py-2 bg-card text-ink focus:outline-none focus:ring-1 focus:ring-line"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted block mb-1">{t('Fuente')}</label>
              <select
                value={form.source}
                onChange={e => set('source', e.target.value)}
                className="w-full text-sm border border-line rounded-lg px-3 py-2 bg-card text-ink focus:outline-none focus:ring-1 focus:ring-line"
              >
                {SOURCES.map(s => <option key={s} value={s}>{t(s)}</option>)}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="text-xs font-medium text-muted block mb-1">{t('URL del anuncio (opcional)')}</label>
              <input
                value={form.url}
                onChange={e => set('url', e.target.value)}
                placeholder="https://..."
                className="w-full text-sm border border-line rounded-lg px-3 py-2 bg-card text-ink focus:outline-none focus:ring-1 focus:ring-line"
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs font-medium text-muted block mb-1">{t('Notas (opcional)')}</label>
              <input
                value={form.notes}
                onChange={e => set('notes', e.target.value)}
                placeholder={t('Ej. Remodelado, mismo edificio, vendido hace 2 meses')}
                className="w-full text-sm border border-line rounded-lg px-3 py-2 bg-card text-ink focus:outline-none focus:ring-1 focus:ring-line"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2 mt-3">{error}</p>
          )}

          <div className="flex gap-2 mt-4">
            <Button size="sm" onClick={handleAdd} loading={saving}>{t('Guardar comparable')}</Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => { setShowForm(false); setError(null); }}
            >
              {t('Cancelar')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
