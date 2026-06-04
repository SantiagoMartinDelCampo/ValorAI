-- Agrega columnas para los nuevos contadores de uso
-- Ejecutar en Supabase Dashboard → SQL Editor

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS predictive_valuations_used INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pdf_reports_used           INTEGER NOT NULL DEFAULT 0;

-- Índice para queries de reset mensual (ya existe en usage_reset_at, pero lo documentamos)
-- CREATE INDEX IF NOT EXISTS users_usage_reset_idx ON users (usage_reset_at);

COMMENT ON COLUMN users.predictive_valuations_used IS 'Contador mensual de valuaciones predictivas (6/12 meses). Límite: trial=0, starter=5, pro/agencia=∞';
COMMENT ON COLUMN users.pdf_reports_used           IS 'Contador mensual de reportes PDF generados. Límite: trial=1, starter=5, pro/agencia=∞';
