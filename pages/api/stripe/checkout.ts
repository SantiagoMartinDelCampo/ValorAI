/**
 * /api/stripe/checkout
 * POST — Crea una Stripe Checkout Session para suscribirse a un plan.
 *
 * Body: { priceId: string }
 * Returns: { url: string } — redirigir al usuario a esta URL
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { z } from 'zod';
import { getStripe, PLANS } from '@/lib/stripe';
import { getServiceClient } from '@/lib/supabase';

const BodySchema = z.object({
  priceId: z.string().min(1),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: tt('Método no permitido') });
  }

  // ── Auth ──────────────────────────────────────────────────────────────────
  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: tt('No autenticado') });
  }

  // ── Validar body ──────────────────────────────────────────────────────────
  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: tt('priceId requerido') });
  }

  const { priceId } = parsed.data;

  // Verificar que el priceId corresponde a un plan válido
  const plan = PLANS.find(p => p.priceId === priceId);
  if (!plan) {
    return res.status(400).json({ error: tt('Plan inválido') });
  }

  try {
    const stripe = getStripe();
    const db = getServiceClient();

    // ── Obtener o crear Stripe Customer ──────────────────────────────────────
    const { data: user } = await db
      .from('users')
      .select('stripe_customer_id, email, name')
      .eq('id', session.user.id)
      .single();

    let customerId: string | undefined = user?.stripe_customer_id ?? undefined;

    if (!customerId) {
      // Crear customer en Stripe
      const customer = await stripe.customers.create({
        email: session.user.email ?? user?.email,
        name: session.user.name ?? user?.name ?? undefined,
        metadata: { userId: session.user.id },
      });
      customerId = customer.id;

      // Guardar en DB
      await db
        .from('users')
        .update({ stripe_customer_id: customerId })
        .eq('id', session.user.id);
    }

    // ── Crear Checkout Session ────────────────────────────────────────────────
    const baseUrl = process.env.NEXTAUTH_URL ?? 'http://localhost:3000';

    const checkoutSession = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${baseUrl}/settings?upgraded=1`,
      cancel_url: `${baseUrl}/pricing?canceled=1`,
      allow_promotion_codes: true,
      billing_address_collection: 'auto',
      locale: 'es',
      metadata: {
        userId: session.user.id,
        plan: plan.key,
      },
      subscription_data: {
        metadata: {
          userId: session.user.id,
          plan: plan.key,
        },
      },
    });

    return res.status(200).json({ url: checkoutSession.url });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error desconocido';
    console.error('[stripe/checkout]', msg);
    return res.status(500).json({ error: tt('Error al crear sesión de pago') });
  }
}
