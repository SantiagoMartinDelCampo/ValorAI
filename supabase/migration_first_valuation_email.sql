-- migration_first_valuation_email.sql
-- Agrega columna para rastrear si ya se envió el email de primera valuación.
-- Ejecutar en Supabase SQL Editor.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS first_valuation_email_sent BOOLEAN NOT NULL DEFAULT FALSE;
