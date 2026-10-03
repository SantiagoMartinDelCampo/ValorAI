import { describe, expect, it } from 'vitest';
import { buildSocialPrompt, cleanSocialCopy, MAX_POST_CHARS } from '@/lib/social-copy';
import type { Valuation } from '@/lib/types';

const valuation = {
  address: 'Calle Hidalgo 123, Col. Centro',
  city: 'Zapopan',
  state: 'Jalisco',
  property_type: 'casa',
  operation_type: 'venta',
  sqm_total: 200,
  sqm_built: 150,
  bedrooms: 3,
  bathrooms: 2,
  parking: 1,
  age_years: 10,
  condition: 'bueno',
  amenities: ['jardín'],
  price_estimate: 4500000,
  ai_description: null,
} as unknown as Valuation;

describe('buildSocialPrompt', () => {
  it('no expone la dirección exacta', () => {
    const p = buildSocialPrompt(valuation, 'facebook');
    expect(p).not.toContain('Hidalgo');
    expect(p).toContain('Zapopan');
  });

  it('incluye datos y el estilo de la plataforma', () => {
    const ig = buildSocialPrompt(valuation, 'instagram');
    expect(ig).toContain('Recámaras: 3');
    expect(ig).toContain('$4,500,000');
    expect(ig).toMatch(/hashtags/i);
  });

  it('pide inglés cuando corresponde', () => {
    expect(buildSocialPrompt(valuation, 'facebook', 'en')).toContain('ENGLISH');
  });
});

describe('cleanSocialCopy', () => {
  it('quita comillas y markdown', () => {
    expect(cleanSocialCopy('"**Casa en Zapopan** con jardín, ideal para familias que buscan espacio."')).toBe(
      'Casa en Zapopan con jardín, ideal para familias que buscan espacio.'
    );
  });

  it('rechaza texto vacío o muy corto', () => {
    expect(cleanSocialCopy('Hola')).toBeNull();
  });

  it('respeta el máximo de la plataforma', () => {
    const out = cleanSocialCopy('a'.repeat(3000));
    expect(out!.length).toBeLessThanOrEqual(MAX_POST_CHARS);
    expect(out!.endsWith('…')).toBe(true);
  });
});
