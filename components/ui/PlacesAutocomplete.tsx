/**
 * PlacesAutocomplete.tsx
 *
 * Input de dirección con autocompletado de Google Maps Places API.
 * - Carga el script de Maps solo una vez (singleton via window.__mapsLoaded)
 * - Restringe sugerencias a México
 * - Al seleccionar una place, llama onPlaceSelect con { address, city, state }
 *
 * Requiere: NEXT_PUBLIC_GOOGLE_MAPS_KEY en .env.local
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { useTranslation } from '@/lib/i18n';

interface PlaceResult {
  address: string; // dirección completa formateada
  city: string;    // localidad / municipio
  state: string;   // estado (ej. "Jalisco")
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  onPlaceSelect: (result: PlaceResult) => void;
  error?: string;
  placeholder?: string;
  label?: string;
  required?: boolean;
}

// ─── Singleton: carga el script solo una vez ──────────────────────────────────
let scriptLoaded = false;
let scriptLoading = false;
const scriptCallbacks: Array<() => void> = [];

function loadMapsScript(apiKey: string): Promise<void> {
  return new Promise((resolve) => {
    if (scriptLoaded) { resolve(); return; }
    scriptCallbacks.push(resolve);
    if (scriptLoading) return;
    scriptLoading = true;

    // Callback global que Maps llama cuando termina de cargar
    (window as any).__mapsInitCallback = () => {
      scriptLoaded = true;
      scriptLoading = false;
      scriptCallbacks.forEach(cb => cb());
      scriptCallbacks.length = 0;
    };

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&callback=__mapsInitCallback&loading=async`;
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  });
}

// ─── Extrae componentes de un Place ──────────────────────────────────────────
function extractPlaceComponents(place: google.maps.places.PlaceResult): PlaceResult {
  const components = place.address_components ?? [];

  const get = (type: string) =>
    components.find(c => c.types.includes(type))?.long_name ?? '';

  // ciudad: primero locality, luego sublocality, luego municipality
  const city =
    get('locality') ||
    get('sublocality_level_1') ||
    get('administrative_area_level_2') ||
    get('administrative_area_level_3');

  // estado: administrative_area_level_1
  const state = get('administrative_area_level_1');

  // dirección: nombre + número o formatted_address sin país
  const address =
    place.formatted_address?.replace(', México', '').replace(', Mexico', '') ??
    `${get('route')} ${get('street_number')}`.trim();

  return { address, city, state };
}

// ─── MX states map (normaliza el nombre devuelto por Google) ─────────────────
const STATE_MAP: Record<string, string> = {
  'Ciudad de México': 'CDMX',
  'Mexico City': 'CDMX',
  'Jalisco': 'Jalisco',
  'Nuevo León': 'Nuevo León',
  'Estado de México': 'Estado de México',
  'Mexico State': 'Estado de México',
  'Puebla': 'Puebla',
  'Querétaro': 'Querétaro',
  'Guanajuato': 'Guanajuato',
  'Yucatán': 'Yucatán',
  'Veracruz': 'Veracruz',
  'Quintana Roo': 'Quintana Roo',
  'Baja California': 'Baja California',
  'Sonora': 'Sonora',
  'Chihuahua': 'Chihuahua',
  'Coahuila': 'Coahuila',
  'Tamaulipas': 'Tamaulipas',
};

export default function PlacesAutocomplete({
  value,
  onChange,
  onPlaceSelect,
  error,
  placeholder = 'Ej. Av. Vallarta 3233, Colonia Chapalita',
  label = 'Dirección',
  required,
}: Props) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const [ready, setReady] = useState(false);
  const [apiKey] = useState(() => process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY ?? '');

  const initAutocomplete = useCallback(() => {
    if (!inputRef.current || autocompleteRef.current) return;

    const ac = new window.google.maps.places.Autocomplete(inputRef.current, {
      componentRestrictions: { country: 'mx' },
      fields: ['address_components', 'formatted_address', 'geometry'],
      types: ['address'],
    });

    ac.addListener('place_changed', () => {
      const place = ac.getPlace();
      if (!place.address_components) return;

      const result = extractPlaceComponents(place);
      // Normalizar estado al valor del select
      const normalizedState = STATE_MAP[result.state] ?? result.state ?? 'Otro';
      onChange(result.address);
      onPlaceSelect({ ...result, state: normalizedState });
    });

    autocompleteRef.current = ac;
  }, [onChange, onPlaceSelect]);

  useEffect(() => {
    if (!apiKey) {
      // Sin key: el input funciona como texto normal
      setReady(true);
      return;
    }

    loadMapsScript(apiKey).then(() => {
      setReady(true);
      initAutocomplete();
    });
  }, [apiKey, initAutocomplete]);

  // Reinit si el ref cambia (rare)
  useEffect(() => {
    if (ready && apiKey) initAutocomplete();
  }, [ready, apiKey, initAutocomplete]);

  const hasKey = !!apiKey;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label className="text-sm font-medium text-ink">
          {t(label)}
          {required && <span className="text-red-500 ml-0.5">*</span>}
          {hasKey && (
            <span className="ml-2 inline-flex items-center gap-1 text-[10px] font-normal text-green-deep bg-green-soft rounded px-1.5 py-0.5">
              <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                <circle cx="12" cy="10" r="3"/>
              </svg>
              Google Maps
            </span>
          )}
        </label>
      )}

      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={t(placeholder)}
          required={required}
          autoComplete="off"
          className={`w-full px-4 py-3 rounded-lg border bg-card text-ink text-sm outline-none placeholder:text-muted focus:ring-2 transition-colors ${
            error
              ? 'border-red-400 focus:border-red-400 focus:ring-red-200'
              : 'border-line focus:border-line-strong focus:ring-line'
          }`}
        />
        {hasKey && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-muted">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" stroke="currentColor" strokeWidth="1.5"/>
              <circle cx="12" cy="10" r="3" stroke="currentColor" strokeWidth="1.5"/>
            </svg>
          </div>
        )}
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}
      {!error && !hasKey && process.env.NODE_ENV === 'development' && (
        <p className="text-xs text-muted opacity-50">
          {t('Sin Google Maps key — autocompletado desactivado')}
        </p>
      )}
    </div>
  );
}
