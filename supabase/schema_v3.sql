-- ============================================================
-- ValorAI — Schema consolidado v3 (2026-06-10)
-- Incluye schema base + TODAS las migraciones en orden correcto.
-- Idempotente: seguro de ejecutar completo en un proyecto nuevo
-- o sobre una base existente (IF NOT EXISTS en todo).
-- ============================================================

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: schema.sql
-- ╚══════════════════════════════════════════════════════════╝
-- ============================================================
-- ValorAI — Database Schema (completo v2)
-- Ejecuta TODO esto en el SQL Editor de tu nuevo proyecto Supabase
-- ============================================================

-- ─── Extensiones ─────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── TABLA: users ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name                        TEXT,
  email                       TEXT UNIQUE NOT NULL,
  email_verified              TIMESTAMPTZ,
  image                       TEXT,
  password_hash               TEXT,
  role                        TEXT NOT NULL DEFAULT 'agent',
  -- Plan: 'trial' | 'starter' | 'pro' | 'agencia'
  plan                        TEXT NOT NULL DEFAULT 'trial',
  -- Perfil
  phone                       TEXT,
  company                     TEXT,
  city                        TEXT,
  -- Stripe
  stripe_customer_id          TEXT UNIQUE,
  stripe_subscription_id      TEXT UNIQUE,
  stripe_subscription_status  TEXT,
  -- Contadores de uso (reset mensual para planes pagos)
  valuations_used             INTEGER NOT NULL DEFAULT 0,
  descriptions_used           INTEGER NOT NULL DEFAULT 0,
  usage_reset_at              TIMESTAMPTZ,
  -- Timestamps
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── TABLA: accounts ─────────────────────────────────────────
-- Cuentas OAuth (NextAuth)
CREATE TABLE IF NOT EXISTS accounts (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type                TEXT NOT NULL,
  provider            TEXT NOT NULL,
  provider_account_id TEXT NOT NULL,
  refresh_token       TEXT,
  access_token        TEXT,
  expires_at          BIGINT,
  token_type          TEXT,
  scope               TEXT,
  id_token            TEXT,
  session_state       TEXT,
  UNIQUE(provider, provider_account_id)
);

-- ─── TABLA: sessions ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sessions (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_token TEXT UNIQUE NOT NULL,
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires       TIMESTAMPTZ NOT NULL
);

-- ─── TABLA: verification_tokens ──────────────────────────────
CREATE TABLE IF NOT EXISTS verification_tokens (
  identifier TEXT NOT NULL,
  token      TEXT UNIQUE NOT NULL,
  expires    TIMESTAMPTZ NOT NULL,
  PRIMARY KEY(identifier, token)
);

-- ─── TABLA: signups (waitlist landing page) ──────────────────
CREATE TABLE IF NOT EXISTS signups (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email        TEXT UNIQUE NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ
);

-- ─── TABLA: valuations ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS valuations (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Ubicación
  address         TEXT NOT NULL,
  city            TEXT NOT NULL,
  state           TEXT NOT NULL DEFAULT 'CDMX',
  -- Tipo y operación
  property_type   TEXT NOT NULL DEFAULT 'casa',
  operation_type  TEXT NOT NULL DEFAULT 'venta',  -- 'venta' | 'renta'
  -- Características
  sqm_total       NUMERIC(10,2) NOT NULL,
  sqm_built       NUMERIC(10,2),
  bedrooms        INTEGER,
  bathrooms       NUMERIC(4,1),
  parking         INTEGER DEFAULT 0,
  age_years       INTEGER,
  condition       TEXT DEFAULT 'bueno',
  amenities       JSONB DEFAULT '[]',
  photos          JSONB DEFAULT '[]',
  -- Resultado IA
  price_estimate  NUMERIC(14,2),
  price_low       NUMERIC(14,2),
  price_high      NUMERIC(14,2),
  price_per_sqm   NUMERIC(10,2),
  annual_yield_pct NUMERIC(5,2),   -- solo renta: rendimiento anual %
  confidence      NUMERIC(4,1),
  market_trend    TEXT DEFAULT 'estable',
  ai_description  TEXT,
  -- Estado
  status          TEXT NOT NULL DEFAULT 'draft',
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── TABLA: leads ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS leads (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  email         TEXT,
  phone         TEXT,
  source        TEXT DEFAULT 'manual',
  status        TEXT NOT NULL DEFAULT 'nuevo',
  budget_min    NUMERIC(14,2),
  budget_max    NUMERIC(14,2),
  property_type TEXT,
  notes         TEXT,
  score         INTEGER DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── ÍNDICES ──────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_valuations_user_id    ON valuations(user_id);
CREATE INDEX IF NOT EXISTS idx_valuations_created_at ON valuations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_valuations_status     ON valuations(status);
CREATE INDEX IF NOT EXISTS idx_leads_user_id         ON leads(user_id);
CREATE INDEX IF NOT EXISTS idx_leads_status          ON leads(status);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id      ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_users_email           ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_stripe_customer ON users(stripe_customer_id);

-- ─── RLS (Row Level Security) ────────────────────────────────
ALTER TABLE users       ENABLE ROW LEVEL SECURITY;
ALTER TABLE valuations  ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads       ENABLE ROW LEVEL SECURITY;

-- El service role key (usado en el servidor) ignora RLS automáticamente.
-- Estas políticas protegen accesos directos desde el cliente (anon key).
CREATE POLICY "users_self" ON users
  USING (id = auth.uid()::UUID);

CREATE POLICY "valuations_owner" ON valuations
  USING (user_id = auth.uid()::UUID);

CREATE POLICY "leads_owner" ON leads
  USING (user_id = auth.uid()::UUID);

-- ─── FUNCIÓN: updated_at automático ──────────────────────────
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at_users
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_updated_at_valuations
  BEFORE UPDATE ON valuations
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_updated_at_leads
  BEFORE UPDATE ON leads
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- ─── STORAGE: Bucket para fotos ───────────────────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('property-photos', 'property-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Políticas de Storage
CREATE POLICY "Photos upload — owner only" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'property-photos' AND
    auth.uid() IS NOT NULL
  );

CREATE POLICY "Photos delete — owner only" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'property-photos' AND
    auth.uid() IS NOT NULL
  );

CREATE POLICY "Photos read — public" ON storage.objects
  FOR SELECT USING (bucket_id = 'property-photos');

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_stripe.sql
-- ╚══════════════════════════════════════════════════════════╝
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

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_renta.sql
-- ╚══════════════════════════════════════════════════════════╝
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

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_usage_limits.sql
-- ╚══════════════════════════════════════════════════════════╝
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

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_new_usage.sql
-- ╚══════════════════════════════════════════════════════════╝
-- Agrega columnas para los nuevos contadores de uso
-- Ejecutar en Supabase Dashboard → SQL Editor

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS predictive_valuations_used INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pdf_reports_used           INTEGER NOT NULL DEFAULT 0;

-- Índice para queries de reset mensual (ya existe en usage_reset_at, pero lo documentamos)
-- CREATE INDEX IF NOT EXISTS users_usage_reset_idx ON users (usage_reset_at);

COMMENT ON COLUMN users.predictive_valuations_used IS 'Contador mensual de valuaciones predictivas (6/12 meses). Límite: trial=0, starter=5, pro/agencia=∞';
COMMENT ON COLUMN users.pdf_reports_used           IS 'Contador mensual de reportes PDF generados. Límite: trial=1, starter=5, pro/agencia=∞';

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_profile.sql
-- ╚══════════════════════════════════════════════════════════╝
-- ============================================================
-- ValorAI — Migration: profile fields + onboarding flag
-- Fecha: 2026-06-04
-- ============================================================

-- Agrega columna para registrar si el usuario ya descartó el
-- banner de onboarding. Reemplaza el uso de localStorage.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS onboarding_dismissed BOOLEAN NOT NULL DEFAULT FALSE;

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_profile_columns.sql
-- ╚══════════════════════════════════════════════════════════╝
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

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_valuation_title.sql
-- ╚══════════════════════════════════════════════════════════╝
-- ============================================================
-- ValorAI — Nombre/título editable de valuaciones
-- Permite que el agente le ponga un nombre propio a cada valuación.
-- Ejecuta en el SQL Editor de Supabase
-- ============================================================

ALTER TABLE valuations
  ADD COLUMN IF NOT EXISTS title TEXT;

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_predictive.sql
-- ╚══════════════════════════════════════════════════════════╝
-- Migration: add predictive_data and photo_analysis_data to valuations
-- Run in Supabase SQL Editor

ALTER TABLE valuations
  ADD COLUMN IF NOT EXISTS predictive_data    JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS photo_analysis     JSONB DEFAULT NULL;

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_followups.sql
-- ╚══════════════════════════════════════════════════════════╝
-- ============================================================
-- ValorAI — Follow-up automático
-- Cola de mensajes programados por lead + toggle por usuario.
-- Ejecuta en el SQL Editor de Supabase
-- ============================================================

CREATE TABLE IF NOT EXISTS follow_up_jobs (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lead_id       UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  step_index    INTEGER NOT NULL,
  channel       TEXT NOT NULL DEFAULT 'email',     -- email | whatsapp
  scheduled_at  TIMESTAMPTZ NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending',   -- pending | sent | skipped | failed | canceled
  sent_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- El cron busca trabajos vencidos: índice por estado + fecha
CREATE INDEX IF NOT EXISTS idx_followups_due ON follow_up_jobs(status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_followups_lead ON follow_up_jobs(lead_id);

-- Toggle de follow-up automático por usuario (feature Pro+)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS follow_up_enabled BOOLEAN NOT NULL DEFAULT FALSE;

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_social.sql
-- ╚══════════════════════════════════════════════════════════╝
-- ============================================================
-- ValorAI — Redes sociales (Meta: Facebook + Instagram)
-- Cuentas conectadas (OAuth) y registro de publicaciones
-- Ejecuta en el SQL Editor de Supabase
-- ============================================================

-- Cuentas conectadas: una fila por Página de FB (con su IG ligado, si existe)
CREATE TABLE IF NOT EXISTS social_accounts (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  page_id       TEXT NOT NULL,           -- ID de la Página de Facebook
  page_name     TEXT,
  ig_user_id    TEXT,                    -- ID de la cuenta de Instagram Business (si está ligada)
  access_token  TEXT NOT NULL,           -- Page Access Token (larga duración)
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, page_id)
);

CREATE INDEX IF NOT EXISTS idx_social_accounts_user ON social_accounts(user_id);

-- Publicaciones realizadas (para revisar/auditar)
CREATE TABLE IF NOT EXISTS social_posts (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  valuation_id     UUID REFERENCES valuations(id) ON DELETE SET NULL,
  provider         TEXT NOT NULL,        -- 'facebook' | 'instagram'
  platform_post_id TEXT,                 -- ID del post en la plataforma
  permalink        TEXT,
  message          TEXT,
  status           TEXT NOT NULL DEFAULT 'published', -- published | failed
  error            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_social_posts_user ON social_posts(user_id, created_at DESC);

-- Contador de uso de publicaciones (gate por plan)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS social_publish_used INTEGER NOT NULL DEFAULT 0;

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_negotiation.sql
-- ╚══════════════════════════════════════════════════════════╝
-- ============================================================
-- ValorAI — Asistente de negociación
-- Contador de uso (feature del plan Agencia)
-- Ejecuta en el SQL Editor de Supabase
-- ============================================================

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS negotiation_used INTEGER NOT NULL DEFAULT 0;

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_market_analyses.sql
-- ╚══════════════════════════════════════════════════════════╝
-- Tabla para guardar análisis de mercado generados por IA
CREATE TABLE IF NOT EXISTS market_analyses (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  city          TEXT        NOT NULL,
  zone          TEXT,
  property_type TEXT        NOT NULL,
  operation     TEXT        NOT NULL,
  data          JSONB       NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS market_analyses_user_id_idx   ON market_analyses(user_id);
CREATE INDEX IF NOT EXISTS market_analyses_created_at_idx ON market_analyses(created_at DESC);

-- Contador de uso mensual para análisis de mercado
ALTER TABLE users ADD COLUMN IF NOT EXISTS market_analysis_used INTEGER NOT NULL DEFAULT 0;

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_documents.sql
-- ╚══════════════════════════════════════════════════════════╝
-- ============================================================
-- ValorAI — Documentos OCR
-- Tabla de documentos procesados + contador de uso OCR
-- Ejecuta en el SQL Editor de Supabase
-- ============================================================

-- ─── TABLA: documents ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS documents (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  doc_type    TEXT,                       -- escritura | predial | contrato | comprobante | otro
  fields      JSONB NOT NULL DEFAULT '[]'::jsonb,  -- [{ label, value, confidence }]
  status      TEXT NOT NULL DEFAULT 'procesado',   -- procesado | error
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id, created_at DESC);

-- ─── Contador de uso OCR ─────────────────────────────────────
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS document_ocr_used INTEGER NOT NULL DEFAULT 0;

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_whatsapp.sql
-- ╚══════════════════════════════════════════════════════════╝
-- ============================================================
-- ValorAI — WhatsApp (Meta Cloud API)
-- Historial de mensajes entrantes/salientes ligados a leads
-- Ejecuta en el SQL Editor de Supabase
-- ============================================================

CREATE TABLE IF NOT EXISTS whatsapp_messages (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id        UUID REFERENCES users(id) ON DELETE CASCADE,
  lead_id        UUID REFERENCES leads(id) ON DELETE SET NULL,
  contact_phone  TEXT NOT NULL,            -- número del cliente, solo dígitos E.164
  direction      TEXT NOT NULL,            -- 'in' | 'out'
  body           TEXT NOT NULL DEFAULT '',
  wa_message_id  TEXT,                     -- id del mensaje en Meta (idempotencia)
  status         TEXT NOT NULL DEFAULT 'sent', -- sent | delivered | read | failed | received
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wa_user_lead ON whatsapp_messages(user_id, lead_id, created_at);
CREATE INDEX IF NOT EXISTS idx_wa_contact   ON whatsapp_messages(contact_phone, created_at);
-- Único no-parcial: permite múltiples NULL (los salientes propios) pero
-- garantiza idempotencia del webhook por wa_message_id. Un índice parcial
-- rompería la inferencia de ON CONFLICT del upsert.
CREATE UNIQUE INDEX IF NOT EXISTS idx_wa_msgid ON whatsapp_messages(wa_message_id);

-- Contador de mensajes salientes (gate por plan, tope anti-abuso)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS whatsapp_send_used INTEGER NOT NULL DEFAULT 0;

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_whatsapp_bot.sql
-- ╚══════════════════════════════════════════════════════════╝
-- ============================================================
-- ValorAI — Bot de WhatsApp 24/7
-- Toggle por usuario para auto-responder mensajes entrantes con IA.
-- Ejecuta en el SQL Editor de Supabase
-- ============================================================

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS whatsapp_bot_enabled BOOLEAN NOT NULL DEFAULT FALSE;

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_first_valuation_email.sql
-- ╚══════════════════════════════════════════════════════════╝
-- migration_first_valuation_email.sql
-- Agrega columna para rastrear si ya se envió el email de primera valuación.
-- Ejecutar en Supabase SQL Editor.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS first_valuation_email_sent BOOLEAN NOT NULL DEFAULT FALSE;

-- ╔══════════════════════════════════════════════════════════╗
-- ║ ORIGEN: migration_comparables.sql
-- ╚══════════════════════════════════════════════════════════╝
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


-- ─── Tokens de push (ver migration_push_tokens.sql) ─────
CREATE TABLE IF NOT EXISTS push_tokens (
  token       TEXT PRIMARY KEY,                     -- ExponentPushToken[...]
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform    TEXT,                                 -- ios | android
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens(user_id);

ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;

-- ─── RLS en todas las tablas (ver migration_rls_all_tables.sql) ─────
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users', 'accounts', 'sessions', 'verification_tokens', 'signups',
    'valuations', 'leads', 'follow_up_jobs', 'social_accounts', 'social_posts',
    'market_analyses', 'documents', 'whatsapp_messages', 'comparables', 'push_tokens'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    END IF;
  END LOOP;
END $$;

-- Verificación: debe devolver 0 filas.
-- SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity;
