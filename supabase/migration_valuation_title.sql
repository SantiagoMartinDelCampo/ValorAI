-- ============================================================
-- ValorAI — Nombre/título editable de valuaciones
-- Permite que el agente le ponga un nombre propio a cada valuación.
-- Ejecuta en el SQL Editor de Supabase
-- ============================================================

ALTER TABLE valuations
  ADD COLUMN IF NOT EXISTS title TEXT;
