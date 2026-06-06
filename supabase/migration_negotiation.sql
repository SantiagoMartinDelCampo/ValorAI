-- ============================================================
-- ValorAI — Asistente de negociación
-- Contador de uso (feature del plan Agencia)
-- Ejecuta en el SQL Editor de Supabase
-- ============================================================

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS negotiation_used INTEGER NOT NULL DEFAULT 0;
