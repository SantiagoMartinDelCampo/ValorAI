import { describe, expect, it } from 'vitest';
import { safeEqual } from '@/lib/secure-compare';

describe('safeEqual', () => {
  it('compara strings', () => {
    expect(safeEqual('secret', 'secret')).toBe(true);
    expect(safeEqual('secret', 'Secret')).toBe(false);
  });

  it('no lanza con longitudes distintas', () => {
    expect(safeEqual('a', 'a-much-longer-value')).toBe(false);
    expect(safeEqual('', 'x')).toBe(false);
  });
});
