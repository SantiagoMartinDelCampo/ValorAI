-- ============================================================
-- Migración: Comparables de mercado + precio editable
-- Los comparables anclan la valuación IA a datos reales del
-- mercado en lugar de depender solo del criterio del modelo.
-- ============================================================

CREATE TABLE IF NOT EXISTS comparables (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  valuation_id   UUID NOT NULL REFERENCES valuations(id) ON DELETE CASCADE,
  user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Datos del comparable
  address        TEXT NOT NULL,
  source         TEXT,                -- 'inmuebles24' | 'lamudi' | 'propiedades.com' | 'venta propia' | 'otro'
  url            TEXT,
  price          NUMERIC NOT NULL CHECK (price > 0),     -- precio de venta total o renta mensual según operation_type de la valuación
  sqm            NUMERIC CHECK (sqm > 0),                -- m² construidos
  bedrooms       INTEGER,
  bathrooms      NUMERIC,
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comparables_valuation ON comparables(valuation_id);
CREATE INDEX IF NOT EXISTS idx_comparables_user      ON comparables(user_id);

-- Precio editable manualmente por el agente
ALTER TABLE valuations ADD COLUMN IF NOT EXISTS price_manually_edited BOOLEAN NOT NULL DEFAULT FALSE;
