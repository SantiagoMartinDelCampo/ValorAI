-- ============================================================
-- ValorAI — Migration: profile fields + onboarding flag
-- Fecha: 2026-06-04
-- ============================================================

-- Agrega columna para registrar si el usuario ya descartó el
-- banner de onboarding. Reemplaza el uso de localStorage.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS onboarding_dismissed BOOLEAN NOT NULL DEFAULT FALSE;
