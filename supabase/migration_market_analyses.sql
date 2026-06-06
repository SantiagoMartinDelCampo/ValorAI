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
