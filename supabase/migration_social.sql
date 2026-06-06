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
