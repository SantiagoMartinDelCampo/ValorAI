-- ============================================================
-- ValorAI — RLS en todas las tablas
--
-- La app accede a Postgres SOLO desde el servidor con el service role,
-- que ignora RLS. La anon key es pública (NEXT_PUBLIC_*), así que cualquier
-- tabla sin RLS es legible/escribible por cualquiera vía PostgREST.
--
-- Habilitar RLS sin políticas = deny-all para anon/authenticated.
-- Idempotente: seguro de re-ejecutar.
-- ============================================================

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users', 'accounts', 'sessions', 'verification_tokens', 'signups',
    'valuations', 'leads', 'follow_up_jobs', 'social_accounts', 'social_posts',
    'market_analyses', 'documents', 'whatsapp_messages', 'comparables', 'push_tokens'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    END IF;
  END LOOP;
END $$;

-- Verificación: debe devolver 0 filas.
-- SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity;
