/**
 * ComparableSuggestions — busca comparables reales en portales con IA.
 * El agente revisa cada anuncio (enlace incluido) y elige cuáles agregar:
 * nada se guarda sin su aprobación.
 */
import { useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import Button from '@/components/ui/Button';
import { cn, formatMXN } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';

interface Suggestion {
  address: string;
  price: number;
  sqm: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  source: string | null;
  url: string | null;
}

interface Props {
  valuationId: string;
  isRenta: boolean;
  /** Cuántos comparables caben todavía (el máximo es 10 por valuación). */
  slotsLeft: number;
  onAdded: () => void;
}

type Phase = 'idle' | 'searching' | 'results' | 'empty' | 'error';

export default function ComparableSuggestions({ valuationId, isRenta, slotsLeft, onAdded }: Props) {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<Phase>('idle');
  const [items, setItems] = useState<Suggestion[]>([]);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [message, setMessage] = useState('');
  const [adding, setAdding] = useState(false);

  async function search() {
    setPhase('searching');
    setMessage('');
    try {
      const res = await fetch(`/api/valuations/${valuationId}/comparables/suggest`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) {
        setMessage(json.error ?? t('No se pudo buscar comparables ahora. Intenta de nuevo en unos minutos.'));
        setPhase('error');
        return;
      }
      const data: Suggestion[] = json.data ?? [];
      setItems(data);
      // Preselecciona las primeras para ahorrar clics, sin pasar del cupo.
      setPicked(new Set(data.slice(0, Math.min(3, slotsLeft)).map((_, i) => i)));
      setPhase(data.length ? 'results' : 'empty');
    } catch {
      setMessage(t('No se pudo buscar comparables ahora. Intenta de nuevo en unos minutos.'));
      setPhase('error');
    }
  }

  function toggle(i: number) {
    setPicked(prev => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else if (next.size < slotsLeft) next.add(i);
      return next;
    });
  }

  async function addSelected() {
    setAdding(true);
    try {
      for (const i of Array.from(picked)) {
        const s = items[i];
        await fetch(`/api/valuations/${valuationId}/comparables`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            address: s.address,
            source: s.source,
            url: s.url,
            price: s.price,
            sqm: s.sqm,
            bedrooms: s.bedrooms,
            bathrooms: s.bathrooms,
            notes: t('Sugerido por IA'),
          }),
        });
      }
      onAdded();
      setPhase('idle');
      setItems([]);
      setPicked(new Set());
    } finally {
      setAdding(false);
    }
  }

  if (phase === 'idle') {
    return (
      <Button size="sm" variant="outline" onClick={search} disabled={slotsLeft <= 0}>
        <Search className="w-3.5 h-3.5" /> {t('Sugerir con IA')}
      </Button>
    );
  }

  return (
    <div className="w-full mt-3 border border-line rounded-xl p-4 bg-soft">
      {phase === 'searching' && (
        <div className="flex items-center gap-3 text-sm text-muted" role="status">
          <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin flex-shrink-0" />
          {t('Buscando anuncios en portales inmobiliarios… puede tardar hasta un minuto.')}
        </div>
      )}

      {(phase === 'error' || phase === 'empty') && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={cn('text-sm', phase === 'error' ? 'text-red-600' : 'text-muted')}>
            {phase === 'error' ? message : t('No encontramos anuncios fiables para esta propiedad. Puedes agregarlos manualmente.')}
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={search}>{t('Reintentar')}</Button>
            <Button size="sm" variant="ghost" onClick={() => setPhase('idle')}>{t('Cerrar')}</Button>
          </div>
        </div>
      )}

      {phase === 'results' && (
        <>
          <p className="text-xs text-muted mb-3">
            {t('Encontramos estos anuncios. Abre cada enlace para verificar el precio y los datos antes de agregarlos.')}
          </p>
          <div className="space-y-2">
            {items.map((s, i) => {
              const checked = picked.has(i);
              return (
                <label
                  key={`${s.url ?? s.address}-${i}`}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border px-3 py-2.5 cursor-pointer transition-colors',
                    checked ? 'border-line-strong bg-card' : 'border-line bg-card/50 hover:border-line-strong',
                  )}
                >
                  <input type="checkbox" checked={checked} onChange={() => toggle(i)} className="mt-1 accent-green" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink truncate">{s.address}</p>
                    <p className="text-xs text-muted mt-0.5 tabular">
                      {formatMXN(s.price)}{isRenta ? '/mes' : ''}
                      {s.sqm ? ` · ${s.sqm} m² · ${formatMXN(Math.round(s.price / s.sqm))}/m²` : ''}
                      {s.bedrooms != null ? ` · ${s.bedrooms} ${t('rec')}` : ''}
                      {s.source ? ` · ${s.source}` : ''}
                    </p>
                  </div>
                  {s.url && (
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="flex items-center gap-1 text-xs text-green-deep hover:text-ink h-8 px-1 flex-shrink-0"
                    >
                      {t('Ver anuncio')} <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </label>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
            <p className="text-xs text-muted">
              {t('{n} seleccionados', { n: picked.size })} · {t('Quedan {n} lugares', { n: slotsLeft })}
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setPhase('idle')}>{t('Cancelar')}</Button>
              <Button size="sm" onClick={addSelected} loading={adding} disabled={picked.size === 0}>
                {t('Agregar seleccionados')}
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
