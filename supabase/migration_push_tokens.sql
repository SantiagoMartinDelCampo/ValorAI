-- ============================================================
-- ValorAI — Tokens de push (app móvil, Expo Push Service)
-- Idempotente.
-- ============================================================

CREATE TABLE IF NOT EXISTS push_tokens (
  token       TEXT PRIMARY KEY,                     -- ExponentPushToken[...]
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform    TEXT,                                 -- ios | android
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens(user_id);

ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;
