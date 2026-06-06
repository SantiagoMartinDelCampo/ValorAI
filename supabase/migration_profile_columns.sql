-- ============================================================
-- ValorAI — Migración: columnas de perfil + notificaciones
-- Ejecuta en: Supabase Dashboard → SQL Editor → New query
-- ============================================================

-- Columnas de perfil (posiblemente ausentes si el adaptador NextAuth
-- creó la tabla users antes de que corrieras schema.sql)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS phone               TEXT,
  ADD COLUMN IF NOT EXISTS company             TEXT,
  ADD COLUMN IF NOT EXISTS city                TEXT,
  ADD COLUMN IF NOT EXISTS role                TEXT NOT NULL DEFAULT 'agent',
  ADD COLUMN IF NOT EXISTS password_hash       TEXT,
  ADD COLUMN IF NOT EXISTS plan                TEXT NOT NULL DEFAULT 'trial',
  ADD COLUMN IF NOT EXISTS email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Trigger para updated_at automático (idempotente)
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_updated_at_users ON users;
CREATE TRIGGER set_updated_at_users
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- Verificación: muestra columnas que deberías ver
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'users'
  AND column_name IN ('phone','company','city','role','password_hash','plan','email_notifications','updated_at')
ORDER BY column_name;
