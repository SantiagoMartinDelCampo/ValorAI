import { describe, expect, it } from 'vitest';
import { buildSearchPrompt, parseSearchedComparables } from '@/lib/comparables-search';
import type { Valuation } from '@/lib/types';

const base = { price_estimate: 4500000, sqm_built: 150, sqm_total: 200 };

const row = (over: Record<string, unknown> = {}) => ({
  address: 'Fresno 171, Bosques de San Gonzalo, Zapopan',
  price: 3650000,
  sqm: 159,
  bedrooms: 3,
  bathrooms: 3,
  source: 'Vivanuncios',
  url: 'https://www.vivanuncios.com.mx/a/123',
  ...over,
});

const json = (rows: unknown[]) => '```json\n' + JSON.stringify({ comparables: rows }) + '\n```';

describe('parseSearchedComparables', () => {
  it('acepta anuncios válidos y limpia el formato', () => {
    const out = parseSearchedComparables(json([row()]), base);
    expect(out).toEqual([
      expect.objectContaining({ price: 3650000, sqm: 159, source: 'Vivanuncios', url: 'https://www.vivanuncios.com.mx/a/123' }),
    ]);
  });

  it('descarta precios fuera de rango frente a la estimación', () => {
    const out = parseSearchedComparables(json([row({ price: 90000 }), row({ address: 'Otra calle 5', url: 'https://x.mx/2', price: 40000000 })]), base);
    expect(out).toHaveLength(0);
  });

  it('descarta superficies absurdas', () => {
    expect(parseSearchedComparables(json([row({ sqm: 15 })]), base)).toHaveLength(0);
    expect(parseSearchedComparables(json([row({ sqm: 900 })]), base)).toHaveLength(0);
  });

  it('elimina duplicados por URL', () => {
    const out = parseSearchedComparables(json([row(), row({ address: 'Misma casa, otro texto' })]), base);
    expect(out).toHaveLength(1);
  });

  it('convierte ceros en null y descarta URLs que no son http', () => {
    const [c] = parseSearchedComparables(json([row({ sqm: 0, bedrooms: 0, url: 'javascript:alert(1)' })]), base);
    expect(c.sqm).toBeNull();
    expect(c.bedrooms).toBeNull();
    expect(c.url).toBeNull();
  });

  it('devuelve lista vacía con texto inválido o sin resultados', () => {
    expect(parseSearchedComparables('no encontré nada', base)).toEqual([]);
    expect(parseSearchedComparables('{"comparables":[]}', base)).toEqual([]);
  });

  it('limita a 8 sugerencias', () => {
    const rows = Array.from({ length: 12 }, (_, i) => row({ address: `Calle ${i} 100, Zapopan`, url: `https://x.mx/${i}` }));
    expect(parseSearchedComparables(json(rows), base)).toHaveLength(8);
  });
});

describe('buildSearchPrompt', () => {
  it('pide renta mensual cuando la operación es renta', () => {
    const v = { ...base, operation_type: 'renta', property_type: 'depto', address: 'X', city: 'Zapopan', state: 'Jalisco' } as unknown as Valuation;
    expect(buildSearchPrompt(v)).toContain('RENTA');
    expect(buildSearchPrompt(v)).toContain('MENSUAL');
  });
});
