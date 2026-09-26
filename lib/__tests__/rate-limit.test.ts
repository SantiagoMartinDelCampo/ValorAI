import { beforeEach, describe, expect, it } from 'vitest';
import { findRule, memoryHit, resetMemoryStore, type RateLimitRule } from '@/lib/rate-limit';

describe('findRule', () => {
  it.each([
    ['/api/auth/callback/credentials', 'login'],
    ['/api/auth/mobile-login', 'login'],
    ['/api/auth/register', 'register'],
    ['/api/signup', 'register'],
    ['/api/auth/forgot-password', 'password'],
    ['/api/delete-account', 'password'],
    ['/api/valuations/abc/estimate', 'ai-valuation'],
    ['/api/valuations/abc/analyze-photos', 'ai-valuation'],
    ['/api/leads/abc/score', 'ai-other'],
    ['/api/market', 'ai-other'],
    ['/api/documents', 'ai-other'],
    ['/api/valuations/abc/photos', 'photos'],
    ['/api/valuations', 'crud'],
    ['/api/leads/abc', 'crud'],
  ])('%s → %s', (path, id) => {
    expect(findRule(path)?.id).toBe(id);
  });

  it('no limita sesión ni webhooks', () => {
    expect(findRule('/api/auth/session')).toBeUndefined();
    expect(findRule('/api/stripe/webhook')).toBeUndefined();
    expect(findRule('/api/whatsapp/webhook')).toBeUndefined();
  });
});

describe('memoryHit', () => {
  const rule: RateLimitRule = { id: 't', pattern: /x/, limit: 3, windowMs: 60_000 };

  beforeEach(resetMemoryStore);

  it('bloquea al exceder el límite dentro de la ventana', () => {
    const now = 1_000_000;
    expect(memoryHit('k', rule, now).allowed).toBe(true);
    expect(memoryHit('k', rule, now).allowed).toBe(true);
    expect(memoryHit('k', rule, now).allowed).toBe(true);
    const blocked = memoryHit('k', rule, now + 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfter).toBe(50);
  });

  it('reinicia al terminar la ventana', () => {
    const now = 1_000_000;
    for (let i = 0; i < 4; i++) memoryHit('k', rule, now);
    expect(memoryHit('k', rule, now + 60_000).allowed).toBe(true);
  });

  it('las claves son independientes', () => {
    const now = 1_000_000;
    for (let i = 0; i < 4; i++) memoryHit('a', rule, now);
    expect(memoryHit('b', rule, now).allowed).toBe(true);
  });
});
