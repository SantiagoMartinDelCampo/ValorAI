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
