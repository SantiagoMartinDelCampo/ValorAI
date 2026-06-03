/**
 * /api/stripe/webhook
 *
 * Maneja eventos de Stripe para mantener el plan del usuario sincronizado.
 *
 * Eventos manejados:
 *   - customer.subscription.created  → activar plan
 *   - customer.subscription.updated  → cambio de plan (upgrade/downgrade)
 *   - customer.subscription.deleted  → degradar a trial
 *
 * IMPORTANTE: Esta ruta NO usa bodyParser (necesita el raw body para
 * verificar la firma de Stripe).
 *
 * SETUP:
 * 1. Dashboard → Webhooks → Add endpoint → /api/stripe/webhook
 * 2. Seleccionar: customer.subscription.created/updated/deleted
 * 3. Copiar el Signing Secret → STRIPE_WEBHOOK_SECRET en .env.local
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import Stripe from 'stripe';
import { getStripe, planKeyFromPriceId } from '@/lib/stripe';
import { getServiceClient } from '@/lib/supabase';
import type { PlanKey } from '@/lib/usage';

// ─── Deshabilitar bodyParser para obtener el raw body ────────────────────────
export const config = {
  api: { bodyParser: false },
};

async function getRawBody(req: NextApiRequest): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!sig || !webhookSecret) {
    console.error('[webhook] Falta firma o secret');
    return res.status(400).json({ error: 'Configuración de webhook incompleta' });
  }

  let event: Stripe.Event;

  try {
    const rawBody = await getRawBody(req);
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error';
    console.error('[webhook] Firma inválida:', msg);
    return res.status(400).json({ error: `Webhook Error: ${msg}` });
  }

  const db = getServiceClient();

  try {
    switch (event.type) {
      // ── Suscripción creada o activada ───────────────────────────────────
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const sub = event.data.object as Stripe.Subscription;
        await handleSubscriptionChange(db, sub);
        break;
      }

      // ── Suscripción cancelada / expirada ────────────────────────────────
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        await handleSubscriptionDeleted(db, sub);
        break;
      }

      default:
        // Ignorar eventos no manejados
        break;
    }

    return res.status(200).json({ received: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error interno';
    console.error('[webhook] Error procesando evento:', event.type, msg);
    // Devolver 200 de todas formas para que Stripe no reintente indefinidamente
    return res.status(200).json({ received: true, warning: msg });
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function handleSubscriptionChange(
  db: ReturnType<typeof import('@/lib/supabase').getServiceClient>,
  sub: Stripe.Subscription
): Promise<void> {
  // Determinar el plan por el Price ID del primer item
  const priceId = sub.items.data[0]?.price?.id;
  if (!priceId) {
    console.warn('[webhook] Suscripción sin price ID:', sub.id);
    return;
  }

  const planKey = planKeyFromPriceId(priceId);
  if (!planKey) {
    console.warn('[webhook] Price ID no mapeado a ningún plan:', priceId);
    return;
  }

  // Solo activar si la suscripción está activa o en período de prueba
  const activeStatuses = ['active', 'trialing'];
  if (!activeStatuses.includes(sub.status)) {
    console.log('[webhook] Suscripción no activa:', sub.status);
    return;
  }

  // Obtener el userId desde metadata
  const userId = sub.metadata?.userId;
  if (!userId) {
    console.error('[webhook] Suscripción sin userId en metadata:', sub.id);
    return;
  }

  // Actualizar plan en DB
  const { error } = await db
    .from('users')
    .update({
      plan: planKey,
      stripe_subscription_id: sub.id,
      stripe_subscription_status: sub.status,
      // Resetear contadores al cambiar de plan
      valuations_used: 0,
      descriptions_used: 0,
      usage_reset_at: new Date().toISOString(),
    })
    .eq('id', userId);

  if (error) {
    throw new Error(`DB update error: ${error.message}`);
  }

  console.log(`[webhook] Plan actualizado → ${planKey} para usuario ${userId}`);
}

async function handleSubscriptionDeleted(
  db: ReturnType<typeof import('@/lib/supabase').getServiceClient>,
  sub: Stripe.Subscription
): Promise<void> {
  const userId = sub.metadata?.userId;
  if (!userId) {
    console.error('[webhook] Suscripción eliminada sin userId:', sub.id);
    return;
  }

  // Degradar a trial
  const { error } = await db
    .from('users')
    .update({
      plan: 'trial' as PlanKey,
      stripe_subscription_id: null,
      stripe_subscription_status: 'canceled',
    })
    .eq('id', userId);

  if (error) {
    throw new Error(`DB update error: ${error.message}`);
  }

  console.log(`[webhook] Suscripción cancelada → trial para usuario ${userId}`);
}
