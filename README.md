# ValorAI

SaaS para agentes inmobiliarios en México: valuaciones de propiedades con IA (venta y renta), CRM de leads, descripciones automáticas para listings, reportes PDF, análisis de mercado, publicación en redes y bot de WhatsApp.

## Stack

Next.js 14 (Pages Router) · TypeScript · Tailwind CSS · Supabase (Postgres + Storage) · NextAuth · Google Gemini (2.5 Flash / 3.5 Flash) · Stripe · Resend · Meta Cloud API (WhatsApp, Facebook, Instagram).

## Setup local

1. Clona el repo e instala dependencias:

   ```bash
   npm install
   ```

2. Crea un proyecto en [Supabase](https://supabase.com) y ejecuta **`supabase/schema_v3.sql`** completo en el SQL Editor. Este archivo consolida el schema base y todas las migraciones en el orden correcto, y es idempotente (seguro de re-ejecutar).

   > Las migraciones individuales (`migration_*.sql`) se conservan como historial. Para una base nueva usa solo `schema_v3.sql`.

3. Copia las variables de entorno y llénalas (cada sección de `.env.local.example` tiene instrucciones detalladas de dónde obtener cada key):

   ```bash
   cp .env.local.example .env.local
   ```

4. Corre el servidor de desarrollo:

   ```bash
   npm run dev
   ```

### Variables mínimas para arrancar

Supabase (URL + anon + service role), `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `GOOGLE_AI_API_KEY` y `RESEND_API_KEY`. El resto (Stripe, Maps, WhatsApp, Meta) degradan con gracia si faltan.

## Arquitectura

```
pages/
  valuations/        Valuaciones: formulario, detalle (precio IA, comparables,
                     predictiva, fotos, negociación), listado
  crm/               CRM Kanban de leads (6 columnas, drag & drop)
  market/            Análisis de mercado por zona
  matching/          Matching leads ↔ propiedades
  social/            Publicación Facebook/Instagram
  documents/         OCR de escrituras/prediales con Gemini Vision
  api/               API routes (auth, valuations, leads, stripe, whatsapp, meta, cron)
landing/             Landing pública (App.jsx + template.html). Se compila con
                     scripts/build-landing.mjs a HTML prerenderizado + bundle
                     (corre solo en predev/prebuild; genera robots.txt y sitemap.xml)
components/ui/       Componentes reutilizables (ComparablesPanel, UsageBar, etc.)
lib/
  gemini.ts          Modelos IA. 2.5 Flash para tareas commodity; modelo avanzado
                     (GEMINI_ADVANCED_MODEL, default gemini-3.5-flash) con fallback
                     automático a 2.5 si no está disponible
  usage.ts           Límites por plan — verificación e incremento atómicos (429 al exceder)
  email.ts           Templates transaccionales vía Resend
  stripe.ts          Checkout, webhook y Customer Portal
supabase/            schema_v3.sql (consolidado) + migraciones históricas
```

### Valuación con comparables (importante)

La estimación de precio usa Gemini, pero su precisión depende de anclarla a datos reales:

1. El agente agrega **comparables** (propiedades similares en venta/vendidas) en la página de la valuación.
2. Al regenerar, la IA usa los comparables como **ancla principal de precio** (prioridad sobre sus referencias genéricas de zona) y reporta mayor confianza.
3. El agente puede **ajustar el precio manualmente** (ícono de lápiz); el ajuste se marca con el badge "Ajustado por el agente" y se descarta si se regenera con IA.

Sin comparables, la valuación es solo el criterio del modelo — útil como punto de partida, no como cifra definitiva.

## Planes y límites

Definidos en `lib/usage.ts` (`PLAN_LIMITS`): Trial (14 días) / Starter / Pro / Agencia. Los contadores se verifican e incrementan en una sola query atómica y se resetean el día 1 de cada mes. Nunca confíes en el plan reportado por el cliente: siempre se lee de la DB.

## Deploy (Vercel)

1. Ejecuta `supabase/schema_v3.sql` en el proyecto de Supabase de producción.
2. Push a GitHub y conecta el repo en [vercel.com/new](https://vercel.com/new).
3. Agrega todas las variables de `.env.local` en Vercel (Settings → Environment Variables).
4. Configura el webhook de Stripe con la URL de producción: `https://app.valorai.mx/api/stripe/webhook` (eventos `customer.subscription.*`).
5. El cron de follow-ups ya está en `vercel.json` (diario 9am, plan Hobby compatible); requiere `CRON_SECRET`.
6. Webhook de WhatsApp y Meta callback: ver instrucciones en `.env.local.example`.

Ver `DEPLOY_CHECKLIST.md` para la lista completa.

## Smoke tests post-deploy

1. Registro → login → crear valuación → verificar precio + email de primera valuación.
2. Agregar 2 comparables → regenerar → verificar que el precio se ancla a ellos.
3. Checkout de Stripe en modo test → verificar cambio de plan y Usage Bar.
4. Descargar PDF de una valuación.

## Comandos

```bash
npm run dev          # desarrollo
npm run build        # build de producción
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm test             # vitest
```

## Notas de seguridad

- El service role de Supabase solo se usa server-side (`getServiceClient()`); nunca en el browser.
- Todos los endpoints de API verifican sesión NextAuth y ownership (`user_id`) antes de operar.
- Configura spending caps: Google AI Studio (~$50 USD/mes) y límite de gasto de WhatsApp en Meta Business Suite.
- RLS está habilitado en todas las tablas (`supabase/migration_rls_all_tables.sql`): la anon key no puede leer nada; el servidor usa service role.
- Rate limiting por IP en `lib/rate-limit.ts` (login, registro, reset de password, IA, CRUD). Con `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` el contador es global; sin ellos cae a memoria por instancia (no efectivo en Vercel).
- `WHATSAPP_APP_SECRET` es obligatorio en producción: sin él el webhook rechaza todo.
