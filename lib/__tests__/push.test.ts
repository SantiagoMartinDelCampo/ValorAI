import { describe, expect, it } from 'vitest';
import { isExpoPushToken } from '@/lib/push';

describe('isExpoPushToken', () => {
  it('acepta tokens de Expo', () => {
    expect(isExpoPushToken('ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]')).toBe(true);
    expect(isExpoPushToken('ExpoPushToken[abc]')).toBe(true);
  });

  it('rechaza otros valores', () => {
    expect(isExpoPushToken('')).toBe(false);
    expect(isExpoPushToken('fcm-token-123')).toBe(false);
    expect(isExpoPushToken('ExponentPushToken[]')).toBe(false);
  });
});
