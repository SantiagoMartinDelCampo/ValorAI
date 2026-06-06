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
