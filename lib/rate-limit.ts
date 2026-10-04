/**
 * Rate limiting por IP con ventana fija.
 *
 * - Si UPSTASH_REDIS_REST_URL/TOKEN están configurados, el contador vive en
 *   Redis y es global entre instancias (lo correcto en Vercel).
 * - Si no, cae a un Map en memoria (por instancia) — suficiente en desarrollo.
 *
 * La clave es `ip:ruleId`, no `ip:path`: así /api/valuations/A/estimate y
 * /api/valuations/B/estimate comparten cupo y no se puede evadir cambiando el id.
 */

export interface RateLimitRule {
  id: string;
  pattern: RegExp;
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfter: number;
}

const MIN = 60_000;

// El orden importa: gana la primera regla que coincide.
export const RATE_LIMITS: RateLimitRule[] = [
  // Auth — anti fuerza bruta / spam de emails
  { id: 'login', pattern: /^\/api\/auth\/(callback\/credentials|mobile-login)$/, limit: 10, windowMs: 5 * MIN },
  { id: 'register', pattern: /^\/api\/(auth\/register|signup)$/, limit: 5, windowMs: 10 * MIN },
  { id: 'password', pattern: /^\/api\/(auth\/(forgot|reset)-password|change-password|delete-account)$/, limit: 5, windowMs: 10 * MIN },

  // IA costosa
  {
    id: 'ai-valuation',
    pattern: /^\/api\/valuations\/[^/]+\/(estimate|describe|predict|negotiate|analyze-photos|comparables\/suggest)$/,
    limit: 5,
    windowMs: MIN,
  },
  {
    id: 'ai-other',
    pattern: /^\/api\/(market|documents|social\/generate|leads\/[^/]+\/score)$/,
    limit: 10,
    windowMs: MIN,
  },

  { id: 'photos', pattern: /^\/api\/valuations\/[^/]+\/photos$/, limit: 10, windowMs: MIN },

  // CRUD general
  { id: 'crud', pattern: /^\/api\/(valuations|leads)(\/|$)/, limit: 60, windowMs: MIN },
];

export function findRule(path: string, rules: RateLimitRule[] = RATE_LIMITS): RateLimitRule | undefined {
  return rules.find(r => r.pattern.test(path));
}

// ─── Backend en memoria ──────────────────────────────────────────────────────

const memory = new Map<string, { count: number; windowStart: number }>();
let lastSweep = 0;

export function memoryHit(key: string, rule: RateLimitRule, now = Date.now()): RateLimitResult {
  if (now - lastSweep > 5 * MIN) {
    lastSweep = now;
    memory.forEach((entry, k) => {
      if (now - entry.windowStart > 10 * MIN) memory.delete(k);
    });
  }

  const entry = memory.get(key);
  if (!entry || now - entry.windowStart >= rule.windowMs) {
    memory.set(key, { count: 1, windowStart: now });
    return { allowed: true, limit: rule.limit, remaining: rule.limit - 1, retryAfter: 0 };
  }

  entry.count++;
  const retryAfter = Math.ceil((rule.windowMs - (now - entry.windowStart)) / 1000);
  return {
    allowed: entry.count <= rule.limit,
    limit: rule.limit,
    remaining: Math.max(0, rule.limit - entry.count),
    retryAfter,
  };
}

export function resetMemoryStore() {
  memory.clear();
}

// ─── Backend Upstash (REST, sin dependencias) ────────────────────────────────

async function upstashHit(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
  const windowSec = Math.ceil(rule.windowMs / 1000);
  const res = await fetch(`${process.env.UPSTASH_REDIS_REST_URL}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([
      ['INCR', key],
      ['EXPIRE', key, windowSec, 'NX'],
      ['TTL', key],
    ]),
  });
  if (!res.ok) throw new Error(`Upstash ${res.status}`);

  const [incr, , ttl] = (await res.json()) as { result: number }[];
  const count = incr.result;
  return {
    allowed: count <= rule.limit,
    limit: rule.limit,
    remaining: Math.max(0, rule.limit - count),
    retryAfter: ttl.result > 0 ? ttl.result : windowSec,
  };
}

export async function checkRateLimit(ip: string, path: string): Promise<RateLimitResult | null> {
  const rule = findRule(path);
  if (!rule) return null;

  const key = `rl:${rule.id}:${ip}`;
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      return await upstashHit(key, rule);
    } catch (err) {
      console.error('[rate-limit] Upstash no disponible, usando memoria:', err);
    }
  }
  return memoryHit(key, rule);
}
