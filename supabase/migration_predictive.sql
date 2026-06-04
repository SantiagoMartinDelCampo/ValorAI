-- Migration: add predictive_data and photo_analysis_data to valuations
-- Run in Supabase SQL Editor

ALTER TABLE valuations
  ADD COLUMN IF NOT EXISTS predictive_data    JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS photo_analysis     JSONB DEFAULT NULL;
