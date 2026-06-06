# Standup Diario — ValorAI MVP
**Fecha:** 5 de junio 2026

---

## ✅ Lo que está LISTO

### Módulo 1 — Autenticación (100%)
- Login / Signup con email + password
- NextAuth.js + Supabase Adapter
- Middleware de protección de rutas + rate limiting por IP

### Módulo 2 — Valuación con IA (100%)
- Formulario completo en `/valuations/new` con Google Places Autocomplete
- API POST/GET/PATCH/DELETE para valuaciones
- Integración con Gemini 2.5 Flash → JSON estructurado
- Límites de uso por plan con contadores atómicos

### Módulo 3 — Descripción automática con Gemini Vision (100%)
- Upload de fotos multipart → Supabase Storage
- POST `/api/valuations/[id]/describe` → descripción listing con IA

### Módulo 4 — CRM Kanban (100%)
- Board 6 columnas + drag & drop + modal
- API leads CRUD completa

### Módulo 5 — Google Places Autocomplete (100%)
- Componente reutilizable con graceful degradation si no hay key

### Módulo 6 — Stripe Payments (100%)
- Checkout Session, Webhook, Customer Portal
- Página de precios pública `/pricing`
- 4 planes: Trial / Starter / Pro / Agencia

### Módulo 7 — PDF Export (100%)
- GET `/api/valuations/[id]/pdf` → genera y descarga PDF con @react-pdf/renderer
- Botón "↓ Descargar PDF" en página de detalle

### Módulo 8 — Dashboard Analytics + Fixes (100%)
- 4 KPIs (valuaciones/mes, leads activos, valuación promedio, descripciones IA)
- Gráfica semanal SVG de valuaciones (últimas 8 semanas, split venta/renta)
- Fix localStorage → Supabase para onboarding_dismissed
- Settings conectado a /api/profile

### Módulo 9 — Usage Bar + Email primera valuación (100%) ← CONSTRUIDO HOY

| Archivo | Descripción |
|---|---|
| `pages/dashboard/index.tsx` | Sección "Tu uso este mes" con UsageBar (valuaciones, descripciones, PDFs) cargada desde `/api/usage` |
| `lib/email.js` | Añadida `sendFirstValuationEmail()` con template HTML completo (precio, CTA a valuación, tip de fotos) |
| `pages/api/valuations/[id]/estimate.ts` | Hook post-valuación: envía email al primer `status = complete` (fire-and-forget, marca `first_valuation_email_sent = true` atómicamente) |
| `supabase/migration_first_valuation_email.sql` | `ALTER TABLE users ADD COLUMN IF NOT EXISTS first_valuation_email_sent BOOLEAN DEFAULT FALSE` |

**Cambios principales:**
1. **Usage Bar en Dashboard** — El dashboard ahora muestra una sección "Tu uso este mes" con barras de progreso para Valuaciones, Descripciones IA y PDFs (si el plan lo incluye). Los datos vienen de `/api/usage` (ya existía) y se renderizan con el componente `UsageBar` (ya existía). Solo faltaba la integración.
2. **Email de primera valuación** — Cuando un usuario completa su primera valuación, recibe un email con el precio estimado, un CTA a ver el reporte completo, y un tip para subir fotos. La columna `first_valuation_email_sent` previene duplicados incluso en race conditions.

---

## 🔨 Archivos creados/modificados hoy

```
CREADOS:
  supabase/migration_first_valuation_email.sql  ← Agrega first_valuation_email_sent a users

MODIFICADOS:
  pages/dashboard/index.tsx                     ← UsageBar integrado (uso del plan)
  lib/email.js                                  ← sendFirstValuationEmail() + template HTML
  pages/api/valuations/[id]/estimate.ts         ← Hook de email post-primera-valuación
  STANDUP.md                                    ← este archivo
```

---

## 🚧 Variables de entorno requeridas

```
# Core
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXTAUTH_SECRET=
NEXTAUTH_URL=                # también usada como base URL en el email de primera valuación
RESEND_API_KEY=
ADMIN_SECRET=
ADMIN_EMAIL=

# Gemini
GOOGLE_AI_API_KEY=           # ver lib/gemini.ts

# Stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRICE_STARTER=
STRIPE_PRICE_PRO=
STRIPE_PRICE_AGENCIA=

# Google Places (opcional)
NEXT_PUBLIC_GOOGLE_PLACES_API_KEY=
```

---

## Estado del MVP

| Módulo | Estado |
|---|---|
| Landing page + waitlist | ✅ |
| Autenticación | ✅ |
| Valuación con IA (Gemini 2.5 Flash) | ✅ |
| Descripción automática (Gemini Vision) | ✅ |
| CRM Kanban | ✅ |
| Google Places Autocomplete | ✅ |
| Stripe Payments | ✅ |
| PDF Export | ✅ |
| Dashboard Analytics + API Perfil | ✅ |
| Usage Bar + Email primera valuación | ✅ |

**MVP al 100% — listo para deploy.**

---

## 🎯 Lo que sigue mañana

### Prioridad 1 — Deploy a Vercel (BLOQUEANTE — requiere acción de Nathan)

Antes de deployar, ejecutar en Supabase SQL Editor (en orden):
1. `supabase/schema.sql`
2. `supabase/migration_stripe.sql`
3. `supabase/migration_renta.sql`
4. `supabase/migration_usage_limits.sql`
5. `supabase/migration_profile.sql`
6. `supabase/migration_first_valuation_email.sql` ← nueva

Pasos de deploy:
1. `git push` a GitHub (crear repo si no existe)
2. Conectar en https://vercel.com/new
3. Agregar todas las variables de entorno en Vercel
4. Configurar webhook de Stripe con URL de producción: `https://app.valorai.mx/api/stripe/webhook`

### Prioridad 2 — Tests de humo post-deploy
- Registro → login → primera valuación → verificar email recibido
- Verificar que Usage Bar muestra contadores correctos
- Probar flujo de Stripe en modo test

### Prioridad 3 — Onboarding email al registro (opcional)
- El email de bienvenida actual (`sendWelcomeEmail`) está pensado para la waitlist
- Crear un email de bienvenida específico para registro en la app (distinto tono: "ya tienes acceso")
