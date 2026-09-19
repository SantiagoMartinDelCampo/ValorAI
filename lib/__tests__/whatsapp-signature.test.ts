import crypto from 'crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { verifyWebhookSignature } from '@/lib/whatsapp';

const body = Buffer.from('{"entry":[]}');
const sign = (secret: string) =>
  'sha256=' + crypto.createHmac('sha256', secret).update(body).digest('hex');

describe('verifyWebhookSignature', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('acepta una firma válida y rechaza una inválida', () => {
    vi.stubEnv('WHATSAPP_APP_SECRET', 'app-secret');
    expect(verifyWebhookSignature(body, sign('app-secret'))).toBe(true);
    expect(verifyWebhookSignature(body, sign('otro'))).toBe(false);
    expect(verifyWebhookSignature(body, undefined)).toBe(false);
    expect(verifyWebhookSignature(body, 'sha256=corta')).toBe(false);
  });

  it('en producción rechaza si falta el secret', () => {
    vi.stubEnv('WHATSAPP_APP_SECRET', '');
    vi.stubEnv('NODE_ENV', 'production');
    expect(verifyWebhookSignature(body, undefined)).toBe(false);
  });
});
