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
