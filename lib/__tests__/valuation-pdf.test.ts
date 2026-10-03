import { mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import React from 'react';
import { renderToBuffer } from '@react-pdf/renderer';
import { describe, expect, it } from 'vitest';
import { ValuationPDF } from '@/lib/valuation-pdf';
import type { Comparable, Valuation } from '@/lib/types';

const month = (mid: number, pct: number) => ({ low: mid * 0.94, mid, high: mid * 1.06, change_pct: pct, trend: 'alza' as const });

const valuation = {
  id: 'v1',
  address: 'Calle Hidalgo 123, Col. Centro',
  city: 'Zapopan',
  state: 'Jalisco',
  property_type: 'casa',
  operation_type: 'venta',
  status: 'complete',
  sqm_total: 200,
  sqm_built: 150,
  bedrooms: 3,
  bathrooms: 2,
  parking: 1,
  age_years: 10,
  condition: 'bueno',
  amenities: ['Jardín', 'Seguridad 24h'],
  price_estimate: 4500000,
  price_low: 4200000,
  price_high: 4800000,
  price_per_sqm: 22500,
  confidence: 85,
  market_trend: 'estable',
  ai_description: 'Casa familiar en Zapopan con jardín y buena distribución.',
  notes: null,
  photos: [],
  created_at: '2026-10-03T12:00:00Z',
  updated_at: '2026-10-03T12:00:00Z',
  predictive_data: {
    generated_at: '2026-10-03T12:00:00Z',
    base_price: 4500000,
    confidence: 70,
    months_6: month(4600000, 2.2),
    months_12: month(4750000, 5.5),
    years_2: month(5000000, 11),
    years_3: month(5200000, 15),
    years_5: null,
    risk_factors: ['Tasas de interés altas', 'Oferta nueva en la zona'],
    catalysts: [],
    recommendation: 'Publica ahora: la demanda de la zona se mantiene estable.',
    rationale: '',
  },
} as unknown as Valuation;

const comparables = [
  { id: 'c1', address: 'Calle Berlín 18, Zapopan', source: 'Inmuebles24', price: 4600000, sqm: 170 },
  { id: 'c2', address: 'Río Nilo 64, Zapopan', source: 'Lamudi', price: 5100000, sqm: 195 },
  { id: 'c3', address: 'Hamburgo 205, Zapopan', source: 'Venta propia', price: 4900000, sqm: null },
] as unknown as Comparable[];

const agent = { name: 'Santiago Martin del Campo', company: 'Inmobiliaria Demo', phone: '3342097148', email: 'santiago@example.com', city: 'Guadalajara' };

describe('ValuationPDF', () => {
  it('renderiza con agente, comparables y proyección', async () => {
    const buf = await renderToBuffer(React.createElement(ValuationPDF, { v: valuation, agent, comparables }) as never);
    expect(buf.subarray(0, 4).toString()).toBe('%PDF');
    if (process.env.PDF_OUT) {
      mkdirSync(path.dirname(process.env.PDF_OUT), { recursive: true });
      writeFileSync(process.env.PDF_OUT, buf);
    }
  });

  it('renderiza sin agente ni comparables', async () => {
    const buf = await renderToBuffer(
      React.createElement(ValuationPDF, { v: { ...valuation, predictive_data: null }, agent: {}, comparables: [] }) as never,
    );
    expect(buf.subarray(0, 4).toString()).toBe('%PDF');
  });
});
