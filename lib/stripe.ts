/**
 * lib/stripe.ts
 *
 * Stripe client singleton + configuración de planes.
 *
 * PLANES ValorAI (MXN, facturación mensual):
 *   Trial    — gratis, 14 días, 10 valuaciones totales
 *   Starter  — $249/mes, 15 valuaciones/mes
 *   Pro      — $699/mes, 25 valuaciones/mes
 *   Agencia  — $1,499/mes, 80 valuaciones/mes
 *
 * SETUP EN STRIPE DASHBOARD:
 * 1. Crea 3 productos en https://dashboard.stripe.com/products
 * 2. Copia los Price IDs (price_...) y pégalos en .env.local
 * 3. Habilita el Customer Portal: https://dashboard.stripe.com/settings/billing/portal
 * 4. Crea un webhook endpoint que apunte a /api/stripe/webhook
 *    con los eventos: customer.subscription.created/updated/deleted
 */

import Stripe from 'stripe';
import type { PlanKey } from './usage';

// ─── Stripe client (server-side only) ────────────────────────────────────────
let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) {
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new Error('STRIPE_SECRET_KEY no configurada');
    }
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2026-05-27.dahlia',
      typescript: true,
    });
  }
  return _stripe;
}

// ─── Config de planes ─────────────────────────────────────────────────────────
export interface PlanConfig {
  key: PlanKey;
  name: string;
  priceId: string | null;    // null = gratis/trial
  priceMXN: number;          // precio en MXN/mes (0 = gratis)
  valuations: number | '∞';
  descriptions: number | '∞';
  leads: number | '∞';
  features: string[];
  highlight?: boolean;        // plan recomendado
}

export const PLANS: PlanConfig[] = [
  {
    key: 'trial',
    name: 'Trial',
    priceId: null,
    priceMXN: 0,
    valuations: 3,
    descriptions: 3,
    leads: 10,
    features: [
      '3 valuaciones con IA (total)',
      '3 descripciones automáticas',
      'Sin acceso al CRM',
      '14 días de acceso',
    ],
  },
  {
    key: 'starter',
    name: 'Starter',
    priceId: process.env.STRIPE_PRICE_STARTER ?? null,
    priceMXN: 349,
    valuations: 10,
    descriptions: 8,
    leads: 30,
    features: [
      '10 valuaciones venta + renta/mes',
      '5 valuaciones predictivas (6/12 meses)',
      'Valuación por foto con IA',
      '5 reportes PDF profesionales/mes',
      '8 descripciones automáticas/mes',
      'CRM hasta 30 leads + lead scoring',
    ],
  },
  {
    key: 'pro',
    name: 'Pro',
    priceId: process.env.STRIPE_PRICE_PRO ?? null,
    priceMXN: 799,
    valuations: 25,
    descriptions: 20,
    leads: '∞',
    highlight: true,
    features: [
      '25 valuaciones/mes con IA',
      'Valuaciones predictivas ilimitadas',
      '20 descripciones automáticas/mes',
      'Leads ilimitados + WhatsApp automático',
      'Análisis de mercado por zona',
      'Soporte prioritario',
    ],
  },
  {
    key: 'agencia',
    name: 'Agencia',
    priceId: process.env.STRIPE_PRICE_AGENCIA ?? null,
    priceMXN: 1499,
    valuations: 80,
    descriptions: 60,
    leads: '∞',
    features: [
      '80 valuaciones/mes con IA',
      '60 descripciones automáticas/mes',
      'Leads ilimitados en CRM',
      'Hasta 5 usuarios del equipo',
      'Asistente de negociación IA',
      'Soporte dedicado + onboarding',
    ],
  },
];

/** Obtiene la config de un plan por su key */
export function getPlanConfig(key: PlanKey): PlanConfig {
  return PLANS.find(p => p.key === key) ?? PLANS[0];
}

/** Mapea un Stripe Price ID al plan key correspondiente */
export function planKeyFromPriceId(priceId: string): PlanKey | null {
  const plan = PLANS.find(p => p.priceId === priceId);
  return plan?.key ?? null;
}
