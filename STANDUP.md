# Standup Diario — ValorAI MVP
**Fecha:** 4 de junio 2026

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

### Módulo 8 — Dashboard Analytics + Fixes (100%) ← CONSTRUIDO HOY

| Archivo | Descripción |
|---|---|
| `pages/api/profile.ts` | GET/PATCH perfil del usuario (name, phone, company, city, onboarding_dismissed) |
| `pages/api/valuations/stats.ts` | GET estadísticas semanales (últimas 8 semanas, split venta/renta) + total descripciones |
| `pages/dashboard/index.tsx` | 4º KPI "Descripciones IA" + gráfica semanal SVG + fix localStorage → Supabase |
| `pages/settings/index.tsx` | handleSave ahora guarda en Supabase vía /api/profile (antes era setTimeout fake) |
| `supabase/migration_profile.sql` | ALTER TABLE users ADD COLUMN onboarding_dismissed BOOLEAN |

**Cambios principales:**
1. **Fix localStorage** — El flag `onboarding_dismissed` ya no usa localStorage sino el campo `onboarding_dismissed` en la tabla `users`, gestionado por `/api/profile`. Cumple la regla "No uses localStorage".
2. **Settings funcional** — El formulario de perfil (nombre, teléfono, empresa, ciudad) ahora carga desde Supabase al montar y guarda con PATCH `/api/profile`. Antes era un `setTimeout` falso.
3. **4º KPI: Descripciones IA** — El dashboard ahora muestra 4 tarjetas KPI (2×2 en móvil, 4 columnas en desktop). El contador de descripciones viene de `/api/valuations/stats`.
4. **Gráfica semanal** — Bar chart SVG nativo (sin dependencias nuevas) con barras por tipo de operación (verde=venta, azul=renta), últimas 8 semanas.

---

## 🔨 Archivos creados/modificados hoy

```
CREADOS:
  pages/api/profile.ts                    ← GET/PATCH perfil usuario
  pages/api/valuations/stats.ts           ← Estadísticas semanales
  supabase/migration_profile.sql          ← Agrega onboarding_dismissed a users

MODIFICADOS:
  pages/dashboard/index.tsx               ← 4 KPIs + gráfica + fix localStorage
  pages/settings/index.tsx                ← handleSave conectado a Supabase
  STANDUP.md                              ← este archivo
```

---

## 🚧 Variables de entorno requeridas

```
# Core
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXTAUTH_SECRET=
NEXTAUTH_URL=
RESEND_API_KEY=
ANTHROPIC_API_KEY=        # (actualmente usa Gemini — ver lib/gemini.ts)
ADMIN_SECRET=
ADMIN_EMAIL=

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

**MVP al 100% — listo para deploy.**

---

## 🎯 Lo que sigue mañana

### Prioridad 1 — Deploy a Vercel (BLOQUEANTE — requiere acción de Nathan)

**Antes de deployar, ejecutar en Supabase SQL Editor:**
```sql
-- supabase/migration_profile.sql
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS onboarding_dismissed BOOLEAN NOT NULL DEFAULT FALSE;
```

Pasos completos:
1. Ejecutar migraciones SQL en Supabase SQL Editor (en orden):
   - `supabase/schema.sql`
   - `supabase/migration_stripe.sql`
   - `supabase/migration_renta.sql`
   - `supabase/migration_usage_limits.sql`
   - `supabase/migration_profile.sql`  ← nueva
2. `git push` a GitHub (crear repo si no existe)
3. Conectar en https://vercel.com/new
4. Agregar variables de entorno en Vercel (copiar de `.env.local`)
5. Configurar webhook de Stripe con URL de producción

### Prioridad 2 — Usage bar en dashboard
- Mostrar en el dashboard cuántas valuaciones y descripciones lleva el usuario este mes
- Barra de progreso vs límite del plan
- Conectar con `session.user.valuations_used` y `descriptions_used`

### Prioridad 3 — Email de bienvenida al completar primera valuación
- Enviar email via Resend cuando status cambia a 'complete' por primera vez
- Template HTML con branding ValorAI y CTA a la valuación
