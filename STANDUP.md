# Estado — ValorAI
**Actualizado:** 10 de noviembre 2026

---

## Salud del repo

| Área | Estado |
|---|---|
| Rama | Solo `main`, sincronizada con GitHub |
| CI (GitHub Actions) | ✅ Verde — `npm ci`, typecheck, lint, tests, build |
| Tests | ✅ 49/49 (`lib/__tests__`) |
| Typecheck / lint | ✅ Sin errores ni advertencias |
| Dependencias | ⚠️ 18 vulnerabilidades en producción (4 críticas) — ver abajo |
| Producción | ⚠️ `valorai.mx` y `app.valorai.mx` sin registros DNS: no responden |

---

## Funcionalidad construida

- **Auth:** email + password con NextAuth y Supabase; Bearer token para la app móvil
- **Valuación con IA:** Gemini, comparables sugeridos por IA con búsqueda web y aprobación del agente
- **Descripciones con Gemini Vision** y OCR
- **CRM Kanban** con lead scoring por IA
- **Follow-ups:** motor automático por email, redactado por IA según el lead (cron diario `/api/cron/follow-ups`)
- **WhatsApp + Meta:** mensajería, publicación en redes con copy por plataforma, push a la app móvil
- **Asistente de negociación**
- **PDF del reporte:** datos del agente, comparables y proyección
- **Stripe:** checkout, webhook, portal; planes Trial / Starter / Pro / Agencia
- **Idioma:** solo español (el inglés se retiró en noviembre 2026)
- **Rediseño 2.0:** landing prerenderizada y app con un acento, ⌘K y modo oscuro
- **Seguridad:** RLS en todas las tablas, rutas protegidas, rate limit (Upstash)

Variables de entorno: ver `.env.local.example`.

---

## Pendientes, por prioridad

### 1. Producción no está en línea
El dominio `valorai.mx` está registrado pero no tiene registros DNS, y el proyecto no aparece en la cuenta de Vercel de Santiago. Confirmar en qué cuenta está desplegado (¿la de Nathan?) y apuntar el DNS.

### 2. Vulnerabilidades críticas
- **`next` 14.2.35:** RCE sin autenticación en Image Optimization (se usa `next/image` en `pages/valuations/[id].tsx`), SSRF y bypass de middleware con i18n. Next 14 ya no recibe parches: el arreglo requiere migrar de versión mayor.
- **`next-auth` / `@auth/core` / `@auth/supabase-adapter`:** bypass de normalización de email. Arreglo sin cambio de versión mayor (`npm audit fix`).
- **`zod` 3:** el arreglo es zod 4 (cambio de versión mayor).

### 3. Migración de stack
Next 14 → 15/16 y ESLint 8 → 9, en una rama propia con PR.
