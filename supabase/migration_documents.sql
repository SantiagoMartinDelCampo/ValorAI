-- ============================================================
-- ValorAI — Documentos OCR
-- Tabla de documentos procesados + contador de uso OCR
-- Ejecuta en el SQL Editor de Supabase
-- ============================================================

-- ─── TABLA: documents ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS documents (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  doc_type    TEXT,                       -- escritura | predial | contrato | comprobante | otro
  fields      JSONB NOT NULL DEFAULT '[]'::jsonb,  -- [{ label, value, confidence }]
  status      TEXT NOT NULL DEFAULT 'procesado',   -- procesado | error
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id, created_at DESC);

-- ─── Contador de uso OCR ─────────────────────────────────────
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS document_ocr_used INTEGER NOT NULL DEFAULT 0;
