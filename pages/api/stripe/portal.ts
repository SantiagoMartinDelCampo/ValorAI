/**
 * /api/stripe/portal
 * POST — Crea una sesión del Stripe Customer Portal.
 *
 * Permite al usuario gestionar su suscripción (cambiar plan, cancelar,
 * actualizar método de pago) directamente desde el portal de Stripe.
 *
 * SETUP:
 * Habilitar en: https://dashboard.stripe.com/settings/billing/portal
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { getStripe } from '@/lib/stripe';
import { getServiceClient } from '@/lib/supabase';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  try {
    const db = getServiceClient();

    const { data: user } = await db
      .from('users')
      .select('stripe_customer_id')
      .eq('id', session.user.id)
      .single();

    if (!user?.stripe_customer_id) {
      return res.status(400).json({
        error: 'No tienes una suscripción activa. Selecciona un plan primero.',
      });
    }

    const stripe = getStripe();
    const baseUrl = process.env.NEXTAUTH_URL ?? 'http://localhost:3000';

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: user.stripe_customer_id,
      return_url: `${baseUrl}/settings`,
    });

    return res.status(200).json({ url: portalSession.url });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error desconocido';
    console.error('[stripe/portal]', msg);
    return res.status(500).json({ error: 'Error al abrir portal de facturación' });
  }
}
