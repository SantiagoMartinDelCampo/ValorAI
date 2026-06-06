-- ============================================================
-- ValorAI — Bot de WhatsApp 24/7
-- Toggle por usuario para auto-responder mensajes entrantes con IA.
-- Ejecuta en el SQL Editor de Supabase
-- ============================================================

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS whatsapp_bot_enabled BOOLEAN NOT NULL DEFAULT FALSE;
