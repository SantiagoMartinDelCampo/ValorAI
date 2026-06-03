-- ============================================================
-- ValorAI — Migración: Módulo de Rentas
-- Ejecuta en el SQL Editor de Supabase
-- ============================================================

-- Tipo de operación: venta o renta
ALTER TABLE valuations
  ADD COLUMN IF NOT EXISTS operation_type TEXT NOT NULL DEFAULT 'venta';  -- 'venta' | 'renta'

-- Rendimiento bruto anual (solo rentas)
-- Ej. si la propiedad vale $3M y renta $25k/mes → yield = (25000*12)/3000000 = 10%
ALTER TABLE valuations
  ADD COLUMN IF NOT EXISTS annual_yield_pct NUMERIC(5,2);

-- Índice para filtrar por tipo de operación en historial
CREATE INDEX IF NOT EXISTS idx_valuations_operation_type
  ON valuations(user_id, operation_type);

-- ─── VERIFICACIÓN ──────────────────────────────────────────────────────────────
-- SELECT column_name, data_type, column_default
-- FROM information_schema.columns
-- WHERE table_name = 'valuations'
-- ORDER BY ordinal_position;
