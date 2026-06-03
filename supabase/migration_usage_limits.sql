-- ============================================================
-- ValorAI — Migración: Sistema de límites de uso por plan
-- Ejecutar en el SQL Editor de Supabase
-- ============================================================

-- ─── 1. Agregar columnas de contadores a users ────────────────
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS valuations_used   INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS descriptions_used INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS usage_reset_at    TIMESTAMPTZ;

-- ─── 2. Plan por defecto ya estaba ('trial') — no hay cambio ──

-- ─── 3. Índice para acelerar queries de verificación de uso ───
CREATE INDEX IF NOT EXISTS idx_users_plan ON users(plan);

-- ─── 4. Función para resetear contadores automáticamente ──────
-- (Opcional: cron de Supabase que corre el 1° de cada mes)
CREATE OR REPLACE FUNCTION reset_monthly_usage()
RETURNS void AS $$
BEGIN
  UPDATE users
  SET
    valuations_used   = 0,
    descriptions_used = 0,
    usage_reset_at    = NOW()
  WHERE
    plan != 'trial'
    AND (
      usage_reset_at IS NULL
      OR EXTRACT(MONTH FROM usage_reset_at) != EXTRACT(MONTH FROM NOW())
      OR EXTRACT(YEAR  FROM usage_reset_at) != EXTRACT(YEAR  FROM NOW())
    );
END;
$$ LANGUAGE plpgsql;

-- ─── 5. Verificar que la migración aplicó correctamente ───────
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'users'
  AND column_name IN ('valuations_used', 'descriptions_used', 'usage_reset_at', 'plan');
