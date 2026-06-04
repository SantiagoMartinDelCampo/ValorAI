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
    valuations: 3,                  // total durante 14 días (no mensual)
    descriptions: 3,
    leads: 10,
    predictive_valuations: 0,       // no disponible en trial
    pdf_reports: 1,                 // 1 para mostrar el aha moment
    trial_days: 14,
  },
  starter: {
    valuations: 10,                 // por mes
    descriptions: 8,
    leads: 30,
    predictive_valuations: 5,       // por mes
    pdf_reports: 5,                 // por mes
  },
  pro: {
    valuations: 25,
    descriptions: 20,
    leads: Infinity,
    predictive_valuations: Infinity,
    pdf_reports: Infinity,
  },
  agencia: {
    valuations: 80,
    descriptions: 60,
    leads: Infinity,
    predictive_valuations: Infinity,
    pdf_reports: Infinity,
  },
} as const;

export type PlanKey = keyof typeof PLAN_LIMITS;
export type UsageType = 'valuations' | 'descriptions' | 'predictive_valuations' | 'pdf_reports';

// ─── Resultado de la verificación ────────────────────────────────────────────
export interface UsageCheckResult {
  allowed: boolean;
  remaining: number;         // cuántas quedan después de este uso
  limit: number;
  plan: PlanKey;
  resetAt: string | null;    // fecha de reset (null para trial)
}

/**
 * Verifica si el usuario puede usar el recurso Y lo incrementa atómicamente.
 * Si devuelve allowed: false → NO llamar a la IA.
 *
 * @param userId - ID del usuario autenticado (desde session.user.id)
 * @param type   - 'valuations' | 'descriptions'
 */
export async function checkAndIncrementUsage(
  userId: string,
  type: UsageType
): Promise<UsageCheckResult> {
  const db = getServiceClient();
  const now = new Date();

  // 1. Obtener datos actuales del usuario
  const { data: user, error: fetchErr } = await db
    .from('users')
    .select('plan, valuations_used, descriptions_used, predictive_valuations_used, pdf_reports_used, usage_reset_at, created_at, email_verified')
    .eq('id', userId)
    .single();

  if (fetchErr || !user) {
    throw new Error('Usuario no encontrado');
  }

  const plan = (user.plan as PlanKey) ?? 'trial';
  const limits = PLAN_LIMITS[plan];
  const limit = limits[type] as number;

  // 2. Para usuarios trial — verificar que el email esté verificado
  if (plan === 'trial' && !user.email_verified) {
    return { allowed: false, remaining: 0, limit, plan, resetAt: null };
  }

  // 3. Para usuarios trial — verificar que no hayan pasado 14 días
  if (plan === 'trial') {
    const createdAt = new Date(user.created_at);
    const daysSinceCreation = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceCreation > PLAN_LIMITS.trial.trial_days) {
      return { allowed: false, remaining: 0, limit, plan, resetAt: null };
    }
  }

  // 4. Para planes pagos — verificar si hay que resetear el contador mensual
  let currentUsed: number;
  if (plan !== 'trial') {
    const resetAt = user.usage_reset_at ? new Date(user.usage_reset_at) : null;
    const shouldReset = !resetAt || now.getMonth() !== resetAt.getMonth() || now.getFullYear() !== resetAt.getFullYear();

    if (shouldReset) {
      // Resetear contadores — primer uso del mes
      await db
        .from('users')
        .update({
          valuations_used: 0,
          descriptions_used: 0,
          predictive_valuations_used: 0,
          pdf_reports_used: 0,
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

  // 5. Verificar límite
  if (currentUsed >= limit) {
    return {
      allowed: false,
      remaining: 0,
      limit,
      plan,
      resetAt: plan !== 'trial' ? getNextResetDate(now) : null,
    };
  }

  // 6. Incremento atómico — UPDATE con WHERE para evitar race conditions
  const field = resolveField(type);
  const { data: updated, error: updateErr } = await db
    .from('users')
    .update({ [field]: currentUsed + 1 })
    .eq('id', userId)
    .eq(field, currentUsed) // Condición atómica: solo actualiza si el valor no cambió
    .select(field)
    .single();

  if (updateErr || !updated) {
    // Otro request llegó primero (race condition detectada) — rechazar este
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
 * Devuelve el uso actual del usuario sin incrementar (para el dashboard).
 */
export async function getCurrentUsage(userId: string): Promise<{
  plan: PlanKey;
  valuations: { used: number; limit: number };
  descriptions: { used: number; limit: number };
  resetAt: string | null;
}> {
  const db = getServiceClient();

  const { data: user, error } = await db
    .from('users')
    .select('plan, valuations_used, descriptions_used, usage_reset_at')
    .eq('id', userId)
    .single();

  if (error || !user) throw new Error('Usuario no encontrado');

  const plan = (user.plan as PlanKey) ?? 'trial';
  const limits = PLAN_LIMITS[plan];

  return {
    plan,
    valuations: {
      used: user.valuations_used ?? 0,
      limit: limits.valuations as number,
    },
    descriptions: {
      used: user.descriptions_used ?? 0,
      limit: limits.descriptions as number,
    },
    resetAt: user.usage_reset_at ?? null,
  };
}

// ─── Helpers internos ────────────────────────────────────────────────────────

function getNextResetDate(now: Date): string {
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return next.toISOString();
}

type UserRow = {
  valuations_used: number | null;
  descriptions_used: number | null;
  predictive_valuations_used: number | null;
  pdf_reports_used: number | null;
};

function resolveUsed(type: UsageType, user: UserRow): number {
  switch (type) {
    case 'valuations':            return user.valuations_used ?? 0;
    case 'descriptions':          return user.descriptions_used ?? 0;
    case 'predictive_valuations': return user.predictive_valuations_used ?? 0;
    case 'pdf_reports':           return user.pdf_reports_used ?? 0;
  }
}

function resolveField(type: UsageType): string {
  switch (type) {
    case 'valuations':            return 'valuations_used';
    case 'descriptions':          return 'descriptions_used';
    case 'predictive_valuations': return 'predictive_valuations_used';
    case 'pdf_reports':           return 'pdf_reports_used';
  }
}
