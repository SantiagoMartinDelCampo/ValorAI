/**
 * lib/usage.ts
 *
 * Sistema de límites de uso por plan — protección atómica contra race conditions.
 *
 * ARQUITECTURA DE SEGURIDAD:
 * - El límite se verifica e incrementa en una sola query atómica (UPDATE ... WHERE ... RETURNING)
 * - Si no devuelve filas = límite alcanzado → 429
 * - El plan y contadores se leen SIEMPRE desde la DB, nunca desde el cliente
 * - Los contadores se resetean automáticamente el 1° de cada mes
 */
import { getServiceClient } from './supabase';

// ─── Configuración de planes ──────────────────────────────────────────────────
export const PLAN_LIMITS = {
  trial: {
    valuations: 3,
    descriptions: 3,
    leads: 10,
    predictive_valuations: 0,
    pdf_reports: 1,
    lead_scoring: 0,
    photo_analysis: 0,
    market_analysis: 0,
    document_ocr: 2,
    negotiation: 0,
    social_publish: 0,
    whatsapp_send: 0,
    trial_days: 14,
  },
  starter: {
    valuations: 10,
    descriptions: 8,
    leads: 30,
    predictive_valuations: 5,
    pdf_reports: 5,
    lead_scoring: 10,
    photo_analysis: 5,
    market_analysis: 10,
    document_ocr: 20,
    negotiation: 0,
    social_publish: 10,
    whatsapp_send: 100,
  },
  pro: {
    valuations: 25,
    descriptions: 20,
    leads: 200,
    predictive_valuations: 40,
    pdf_reports: 20,
    lead_scoring: 40,
    photo_analysis: 40,
    market_analysis: 50,
    document_ocr: 60,
    negotiation: 0,
    social_publish: 60,
    whatsapp_send: 500,
  },
  agencia: {
    valuations: 80,
    descriptions: 60,
    leads: 500,
    predictive_valuations: 80,
    pdf_reports: 50,
    lead_scoring: 100,
    photo_analysis: 80,
    market_analysis: 100,
    document_ocr: 150,
    negotiation: 100,
    social_publish: 200,
    whatsapp_send: 2000,
  },
} as const;

export type PlanKey = keyof typeof PLAN_LIMITS;
export type UsageType =
  | 'valuations'
  | 'descriptions'
  | 'predictive_valuations'
  | 'pdf_reports'
  | 'lead_scoring'
  | 'photo_analysis'
  | 'market_analysis'
  | 'document_ocr'
  | 'negotiation'
  | 'social_publish'
  | 'whatsapp_send';

// ─── Resultado de la verificación ────────────────────────────────────────────
export interface UsageCheckResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  plan: PlanKey;
  resetAt: string | null;
}

export interface UsageSnapshot {
  plan: PlanKey;
  resetAt: string | null;
  valuations:            { used: number; limit: number };
  descriptions:          { used: number; limit: number };
  predictive_valuations: { used: number; limit: number };
  pdf_reports:           { used: number; limit: number };
  lead_scoring:          { used: number; limit: number };
  photo_analysis:        { used: number; limit: number };
  market_analysis:       { used: number; limit: number };
  document_ocr:          { used: number; limit: number };
  social_publish:        { used: number; limit: number };
  whatsapp_send:         { used: number; limit: number };
  leads:                 { used: number; limit: number };
}

/**
 * Verifica si el usuario puede usar el recurso Y lo incrementa atómicamente.
 * Si devuelve allowed: false → NO llamar a la IA.
 */
export async function checkAndIncrementUsage(
  userId: string,
  type: UsageType
): Promise<UsageCheckResult> {
  const db = getServiceClient();
  const now = new Date();

  const { data: user, error: fetchErr } = await db
    .from('users')
    .select('plan, valuations_used, descriptions_used, predictive_valuations_used, pdf_reports_used, lead_scoring_used, photo_analysis_used, market_analysis_used, document_ocr_used, negotiation_used, social_publish_used, whatsapp_send_used, usage_reset_at, created_at, email_verified')
    .eq('id', userId)
    .single();

  if (fetchErr || !user) {
    throw new Error('Usuario no encontrado');
  }

  const plan = (user.plan as PlanKey) ?? 'trial';
  const limits = PLAN_LIMITS[plan];
  const limit = limits[type] as number;

  if (plan === 'trial' && !user.email_verified) {
    return { allowed: false, remaining: 0, limit, plan, resetAt: null };
  }

  if (plan === 'trial') {
    const createdAt = new Date(user.created_at);
    const daysSinceCreation = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceCreation > PLAN_LIMITS.trial.trial_days) {
      return { allowed: false, remaining: 0, limit, plan, resetAt: null };
    }
  }

  let currentUsed: number;
  if (plan !== 'trial') {
    const resetAt = user.usage_reset_at ? new Date(user.usage_reset_at) : null;
    const shouldReset =
      !resetAt ||
      now.getMonth() !== resetAt.getMonth() ||
      now.getFullYear() !== resetAt.getFullYear();

    if (shouldReset) {
      await db
        .from('users')
        .update({
          valuations_used:            0,
          descriptions_used:          0,
          predictive_valuations_used: 0,
          pdf_reports_used:           0,
          lead_scoring_used:          0,
          photo_analysis_used:        0,
          market_analysis_used:       0,
          document_ocr_used:          0,
          negotiation_used:           0,
          social_publish_used:        0,
          whatsapp_send_used:         0,
          usage_reset_at: now.toISOString(),
        })
        .eq('id', userId);
      currentUsed = 0;
    } else {
      currentUsed = resolveUsed(type, user);
    }
  } else {
    currentUsed = resolveUsed(type, user);
  }

  if (currentUsed >= limit) {
    return {
      allowed: false,
      remaining: 0,
      limit,
      plan,
      resetAt: plan !== 'trial' ? getNextResetDate(now) : null,
    };
  }

  const field = resolveField(type);
  const { data: updated, error: updateErr } = await db
    .from('users')
    .update({ [field]: currentUsed + 1 })
    .eq('id', userId)
    .eq(field, currentUsed)
    .select(field)
    .single();

  if (updateErr || !updated) {
    return {
      allowed: false,
      remaining: 0,
      limit,
      plan,
      resetAt: plan !== 'trial' ? getNextResetDate(now) : null,
    };
  }

  return {
    allowed: true,
    remaining: limit - (currentUsed + 1),
    limit,
    plan,
    resetAt: plan !== 'trial' ? getNextResetDate(now) : null,
  };
}

/**
 * Devuelve una unidad de cuota cuando la operación falló (best-effort, nunca baja de 0).
 */
export async function refundUsage(userId: string, type: UsageType): Promise<void> {
  try {
    const db = getServiceClient();
    const field = resolveField(type);
    const { data: user } = await db.from('users').select(field).eq('id', userId).single();
    const used = Number((user as Record<string, unknown> | null)?.[field] ?? 0);
    if (used > 0) await db.from('users').update({ [field]: used - 1 }).eq('id', userId).eq(field, used);
  } catch (err) {
    console.error('[usage:refund]', err instanceof Error ? err.message : err);
  }
}

/**
 * Devuelve el uso actual del usuario sin incrementar (para el dashboard).
 */
export async function getCurrentUsage(userId: string): Promise<UsageSnapshot> {
  const db = getServiceClient();

  const [userRes, leadsCountRes] = await Promise.all([
    db
      .from('users')
      .select('plan, valuations_used, descriptions_used, predictive_valuations_used, pdf_reports_used, lead_scoring_used, photo_analysis_used, market_analysis_used, document_ocr_used, social_publish_used, whatsapp_send_used, usage_reset_at')
      .eq('id', userId)
      .single(),
    db
      .from('leads')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId),
  ]);

  if (userRes.error || !userRes.data) throw new Error('Usuario no encontrado');

  const user = userRes.data;
  const plan = (user.plan as PlanKey) ?? 'trial';
  const limits = PLAN_LIMITS[plan];
  const leadsUsed = leadsCountRes.count ?? 0;

  return {
    plan,
    resetAt: user.usage_reset_at ?? null,
    valuations:            { used: user.valuations_used ?? 0,            limit: limits.valuations as number },
    descriptions:          { used: user.descriptions_used ?? 0,          limit: limits.descriptions as number },
    predictive_valuations: { used: user.predictive_valuations_used ?? 0, limit: limits.predictive_valuations as number },
    pdf_reports:           { used: user.pdf_reports_used ?? 0,           limit: limits.pdf_reports as number },
    lead_scoring:          { used: user.lead_scoring_used ?? 0,          limit: limits.lead_scoring as number },
    photo_analysis:        { used: user.photo_analysis_used ?? 0,        limit: limits.photo_analysis as number },
    market_analysis:       { used: (user as any).market_analysis_used ?? 0, limit: limits.market_analysis as number },
    document_ocr:          { used: (user as any).document_ocr_used ?? 0,    limit: limits.document_ocr as number },
    social_publish:        { used: (user as any).social_publish_used ?? 0,  limit: limits.social_publish as number },
    whatsapp_send:         { used: (user as any).whatsapp_send_used ?? 0,   limit: limits.whatsapp_send as number },
    leads:                 { used: leadsUsed,                            limit: limits.leads as number },
  };
}

// ─── Helpers internos ────────────────────────────────────────────────────────

function getNextResetDate(now: Date): string {
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return next.toISOString();
}

type UserRow = {
  valuations_used:            number | null;
  descriptions_used:          number | null;
  predictive_valuations_used: number | null;
  pdf_reports_used:           number | null;
  lead_scoring_used:          number | null;
  photo_analysis_used:        number | null;
  market_analysis_used?:      number | null;
  document_ocr_used?:         number | null;
  negotiation_used?:          number | null;
  social_publish_used?:       number | null;
  whatsapp_send_used?:        number | null;
};

function resolveUsed(type: UsageType, user: UserRow): number {
  switch (type) {
    case 'valuations':            return user.valuations_used ?? 0;
    case 'descriptions':          return user.descriptions_used ?? 0;
    case 'predictive_valuations': return user.predictive_valuations_used ?? 0;
    case 'pdf_reports':           return user.pdf_reports_used ?? 0;
    case 'lead_scoring':          return user.lead_scoring_used ?? 0;
    case 'photo_analysis':        return user.photo_analysis_used ?? 0;
    case 'market_analysis':       return user.market_analysis_used ?? 0;
    case 'document_ocr':          return user.document_ocr_used ?? 0;
    case 'negotiation':           return user.negotiation_used ?? 0;
    case 'social_publish':        return user.social_publish_used ?? 0;
    case 'whatsapp_send':         return user.whatsapp_send_used ?? 0;
  }
}

function resolveField(type: UsageType): string {
  switch (type) {
    case 'valuations':            return 'valuations_used';
    case 'descriptions':          return 'descriptions_used';
    case 'predictive_valuations': return 'predictive_valuations_used';
    case 'pdf_reports':           return 'pdf_reports_used';
    case 'lead_scoring':          return 'lead_scoring_used';
    case 'photo_analysis':        return 'photo_analysis_used';
    case 'market_analysis':       return 'market_analysis_used';
    case 'document_ocr':          return 'document_ocr_used';
    case 'negotiation':           return 'negotiation_used';
    case 'social_publish':        return 'social_publish_used';
    case 'whatsapp_send':         return 'whatsapp_send_used';
  }
}
