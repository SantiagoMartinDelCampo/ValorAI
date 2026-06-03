-- ============================================================
-- ValorAI — Migración: Stripe + planes actualizados
-- Ejecuta en el SQL Editor de Supabase
-- ============================================================

-- ─── 1. Actualizar enum de planes en la columna users.plan ───
-- Los planes anteriores eran: trial | pro | enterprise
-- Los nuevos son: trial | starter | pro | agencia

-- Agregar columnas de Stripe al usuario
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS stripe_customer_id        TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id    TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS stripe_subscription_status TEXT DEFAULT NULL;

-- ─── 2. Agregar columnas de uso (si no existen de la migración anterior) ─────
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS valuations_used    INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS descriptions_used  INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS usage_reset_at     TIMESTAMPTZ;

-- ─── 3. Índices para búsquedas por Stripe customer ID ────────────────────────
CREATE INDEX IF NOT EXISTS idx_users_stripe_customer_id
  ON users(stripe_customer_id);

CREATE INDEX IF NOT EXISTS idx_users_stripe_subscription_id
  ON users(stripe_subscription_id);

-- ─── VERIFICACIÓN ─────────────────────────────────────────────────────────────
-- Ejecuta esto para confirmar que las columnas se crearon:
-- SELECT column_name, data_type FROM information_schema.columns
-- WHERE table_name = 'users'
-- ORDER BY ordinal_position;
