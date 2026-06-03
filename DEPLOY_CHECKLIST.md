# Checklist de Deploy — ValorAI

Completa estos pasos en orden antes del primer deploy a producción.

---

## 1. Supabase — Migraciones pendientes

Ejecuta estas dos queries en el **SQL Editor** de tu proyecto Supabase:

### migration_renta.sql
```sql
ALTER TABLE valuations
  ADD COLUMN IF NOT EXISTS operation_type TEXT NOT NULL DEFAULT 'venta',
  ADD COLUMN IF NOT EXISTS annual_yield_pct NUMERIC(5,2);

CREATE INDEX IF NOT EXISTS idx_valuations_user_operation
  ON valuations(user_id, operation_type);
```

### migration_stripe.sql
```sql
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_status TEXT;

CREATE INDEX IF NOT EXISTS idx_users_stripe_customer
  ON users(stripe_customer_id);
```

---

## 2. Variables de entorno en Vercel

En Vercel Dashboard → Settings → Environment Variables, agrega:

### Supabase
| Variable | Dónde obtenerla |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API → anon public |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API → service_role (secret) |

### NextAuth
| Variable | Valor |
|---|---|
| `NEXTAUTH_URL` | https://tudominio.com (tu dominio real) |
| `NEXTAUTH_SECRET` | Genera con: `openssl rand -base64 32` |

### Google AI (Gemini)
| Variable | Dónde obtenerla |
|---|---|
| `GOOGLE_AI_API_KEY` | console.cloud.google.com → APIs → Gemini API → Credenciales |

### Google Places
| Variable | Dónde obtenerla |
|---|---|
| `NEXT_PUBLIC_GOOGLE_PLACES_KEY` | console.cloud.google.com → APIs → Places API → Credenciales |

### Stripe (cuando estés listo para cobrar)
| Variable | Dónde obtenerla |
|---|---|
| `STRIPE_SECRET_KEY` | dashboard.stripe.com → Developers → API keys |
| `STRIPE_WEBHOOK_SECRET` | dashboard.stripe.com → Webhooks → tu endpoint |
| `STRIPE_PRICE_STARTER` | dashboard.stripe.com → Products → Starter → Price ID |
| `STRIPE_PRICE_PRO` | dashboard.stripe.com → Products → Pro → Price ID |
| `STRIPE_PRICE_AGENCIA` | dashboard.stripe.com → Products → Agencia → Price ID |

---

## 3. Conectar dominio en Vercel

1. Vercel Dashboard → tu proyecto → Settings → Domains
2. Agrega tu dominio (ej: valorai.mx)
3. Vercel te da dos registros DNS: un A record y un CNAME
4. Ve al panel de tu registrador de dominio y agrega esos registros
5. Espera 5-30 minutos para propagación

---

## 4. Configurar Stripe Webhook

1. dashboard.stripe.com → Developers → Webhooks → Add endpoint
2. URL: `https://tudominio.com/api/stripe/webhook`
3. Eventos a escuchar:
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
4. Copia el Signing Secret → pégalo en `STRIPE_WEBHOOK_SECRET` en Vercel

---

## 5. Deploy

```bash
# Conectar repo a Vercel (primera vez)
npx vercel

# Deploy a producción
npx vercel --prod
```

O bien: conecta el repo de GitHub en Vercel Dashboard y cada push a `main` hace deploy automático.

---

## 6. Verificación post-deploy

- [ ] Registro de usuario funciona
- [ ] Login funciona
- [ ] Crear valuación (draft) funciona
- [ ] Llamada a Gemini devuelve estimación
- [ ] CRM carga leads
- [ ] Página de precios visible
- [ ] `/privacy` y `/terms` accesibles
- [ ] Dark mode funciona en todas las páginas
- [ ] Dominio con HTTPS activo

---

## Errores pre-existentes conocidos (no bloquean deploy)

`PlacesAutocomplete.tsx` tiene 4 errores de TypeScript por falta de `@types/google.maps`.
Fix: `npm install --save-dev @types/google.maps`
