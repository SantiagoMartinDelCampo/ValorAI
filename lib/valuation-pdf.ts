/**
 * lib/valuation-pdf.ts
 * Reporte PDF de una valuación (react-pdf). Lo usa /api/valuations/[id]/pdf.
 */
import React from 'react';
import { Document, Page, View, Text, StyleSheet } from '@react-pdf/renderer';
import { placeName } from '@/lib/utils';
import type { Comparable, PredictiveData, Valuation } from '@/lib/types';

export interface AgentInfo {
  name?: string | null;
  company?: string | null;
  phone?: string | null;
  email?: string | null;
  city?: string | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatMXN(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

const CONDITION_LABELS: Record<string, string> = {
  nuevo: 'Nuevo / En construcción',
  excelente: 'Excelente',
  bueno: 'Bueno',
  regular: 'Regular',
  malo: 'Necesita remodelación',
};

const TREND_LABELS: Record<string, string> = {
  // Sin flechas: la fuente Helvetica del PDF no las incluye.
  alza: 'Mercado en alza',
  estable: 'Mercado estable',
  baja: 'Mercado a la baja',
};

// ─── Estilos PDF ─────────────────────────────────────────────────────────────

const GREEN = '#10B981';
const GREEN_SOFT = '#ECFDF5';
const INK = '#111827';
const MUTED = '#6B7280';
const LINE = '#E5E7EB';
const SOFT = '#F9FAFB';
const WHITE = '#FFFFFF';

const AMBER = '#B45309';

const styles = StyleSheet.create({
  agentBox: {
    marginBottom: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: SOFT,
  },
  agentLabel: { fontSize: 7, color: MUTED, fontFamily: 'Helvetica-Bold', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 },
  agentName: { fontSize: 12, fontFamily: 'Helvetica-Bold', color: INK },
  agentMeta: { fontSize: 9, color: MUTED, marginTop: 2 },
  tableHead: { flexDirection: 'row', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: LINE },
  tableRow: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: LINE },
  th: { fontSize: 7, color: MUTED, fontFamily: 'Helvetica-Bold', textTransform: 'uppercase', letterSpacing: 0.6 },
  td: { fontSize: 9, color: INK },
  tdMuted: { fontSize: 8, color: MUTED },
  projRow: { flexDirection: 'row', gap: 10 },
  projBox: { flexGrow: 1, flexBasis: 0, padding: 10, borderRadius: 6, borderWidth: 1, borderColor: LINE },
  projLabel: { fontSize: 7, color: MUTED, fontFamily: 'Helvetica-Bold', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 3 },
  projValue: { fontSize: 13, fontFamily: 'Helvetica-Bold', color: INK },
  projChange: { fontSize: 8, marginTop: 2 },
  bullet: { fontSize: 9, color: INK, lineHeight: 1.5, marginBottom: 2 },
  note: { fontSize: 8, color: MUTED, marginTop: 8, lineHeight: 1.5 },
  page: {
    fontFamily: 'Helvetica',
    backgroundColor: WHITE,
    paddingTop: 0,
    paddingBottom: 40,
    paddingHorizontal: 0,
  },
  // ── Header strip ──────────────────────────────────────────────────────────
  header: {
    backgroundColor: GREEN,
    paddingVertical: 28,
    paddingHorizontal: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  headerLeft: {
    flexDirection: 'column',
    gap: 4,
  },
  headerBrand: {
    fontSize: 22,
    fontFamily: 'Helvetica-Bold',
    color: WHITE,
    letterSpacing: 0.5,
  },
  headerTagline: {
    fontSize: 9,
    color: '#D1FAE5',
    letterSpacing: 0.3,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  headerDate: {
    fontSize: 9,
    color: '#D1FAE5',
  },
  headerBadge: {
    marginTop: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  headerBadgeText: {
    fontSize: 9,
    color: WHITE,
    fontFamily: 'Helvetica-Bold',
  },
  // ── Body ──────────────────────────────────────────────────────────────────
  body: {
    paddingHorizontal: 40,
    paddingTop: 28,
  },
  // ── Section ───────────────────────────────────────────────────────────────
  section: {
    marginBottom: 18,
    backgroundColor: WHITE,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: LINE,
    overflow: 'hidden',
  },
  sectionHeader: {
    backgroundColor: SOFT,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: LINE,
  },
  sectionTitle: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: MUTED,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  sectionBody: {
    padding: 16,
  },
  // ── Precio principal ──────────────────────────────────────────────────────
  priceCard: {
    backgroundColor: GREEN_SOFT,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: 20,
    marginBottom: 18,
  },
  priceLabel: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: '#059669',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  priceMain: {
    fontSize: 36,
    fontFamily: 'Helvetica-Bold',
    color: INK,
    letterSpacing: -1,
  },
  pricePerMonth: {
    fontSize: 11,
    color: MUTED,
    marginTop: 2,
  },
  priceRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
  priceRangeBox: {
    flex: 1,
    backgroundColor: WHITE,
    borderRadius: 6,
    padding: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
  },
  priceRangeLabel: {
    fontSize: 7,
    color: '#059669',
    marginBottom: 3,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  priceRangeValue: {
    fontSize: 13,
    fontFamily: 'Helvetica-Bold',
    color: INK,
  },
  // ── Métricas ──────────────────────────────────────────────────────────────
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  metricBox: {
    flex: 1,
    backgroundColor: SOFT,
    borderRadius: 6,
    padding: 10,
  },
  metricLabel: {
    fontSize: 7,
    color: MUTED,
    marginBottom: 3,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  metricValue: {
    fontSize: 13,
    fontFamily: 'Helvetica-Bold',
    color: INK,
  },
  metricHint: {
    fontSize: 7,
    color: MUTED,
    marginTop: 2,
  },
  trendBadge: {
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: WHITE,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  trendText: {
    fontSize: 8,
    color: '#059669',
    fontFamily: 'Helvetica-Bold',
  },
  // ── Grid de datos ─────────────────────────────────────────────────────────
  dataGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  dataItem: {
    width: '30%',
  },
  dataLabel: {
    fontSize: 7,
    color: MUTED,
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  dataValue: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: INK,
  },
  // ── Amenidades ────────────────────────────────────────────────────────────
  amenitiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  amenityPill: {
    backgroundColor: GREEN_SOFT,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  amenityText: {
    fontSize: 8,
    color: '#059669',
    fontFamily: 'Helvetica-Bold',
  },
  // ── Descripción IA ────────────────────────────────────────────────────────
  descText: {
    fontSize: 9,
    color: INK,
    lineHeight: 1.6,
  },
  aiLabel: {
    fontSize: 7,
    color: GREEN,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  // ── Notas ─────────────────────────────────────────────────────────────────
  notesText: {
    fontSize: 9,
    color: INK,
    lineHeight: 1.6,
    fontStyle: 'italic',
  },
  // ── Footer ────────────────────────────────────────────────────────────────
  footer: {
    marginTop: 8,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: LINE,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerLeft: {
    fontSize: 8,
    color: MUTED,
  },
  footerBrand: {
    fontSize: 8,
    color: GREEN,
    fontFamily: 'Helvetica-Bold',
  },
  footerDisclaimer: {
    fontSize: 7,
    color: MUTED,
    marginTop: 4,
    lineHeight: 1.4,
  },
});

// ─── Documento PDF ────────────────────────────────────────────────────────────

const h = React.createElement;

function agentBox(agent: AgentInfo) {
  if (!agent.name) return null;
  const meta = [agent.company, agent.phone && `Tel. ${agent.phone}`, agent.email, agent.city].filter(Boolean).join('  ·  ');
  return h(
    View,
    { style: styles.agentBox },
    h(Text, { style: styles.agentLabel }, 'Preparado por'),
    h(Text, { style: styles.agentName }, agent.name),
    meta ? h(Text, { style: styles.agentMeta }, meta) : null,
  );
}

function comparablesSection(comps: Comparable[], isRenta: boolean) {
  if (comps.length === 0) return null;
  const cols = { addr: 4, src: 2, sqm: 1.3, price: 2, ppm: 2 } as const;
  const cell = (flex: number, align: 'left' | 'right' = 'left') => ({ flexGrow: flex, flexBasis: 0, textAlign: align });
  const prices = comps.map((c) => c.price).sort((a, b) => a - b);
  const median = prices[Math.floor(prices.length / 2)];
  return h(
    View,
    { style: styles.section, wrap: false },
    h(View, { style: styles.sectionHeader }, h(Text, { style: styles.sectionTitle }, 'Comparables de mercado')),
    h(
      View,
      { style: styles.sectionBody },
      h(
        View,
        { style: styles.tableHead },
        h(Text, { style: [styles.th, cell(cols.addr)] }, 'Dirección'),
        h(Text, { style: [styles.th, cell(cols.src)] }, 'Fuente'),
        h(Text, { style: [styles.th, cell(cols.sqm, 'right')] }, 'm²'),
        h(Text, { style: [styles.th, cell(cols.price, 'right')] }, isRenta ? 'Renta' : 'Precio'),
        h(Text, { style: [styles.th, cell(cols.ppm, 'right')] }, isRenta ? '$/m²/mes' : '$/m²'),
      ),
      ...comps.slice(0, 8).map((c) =>
        h(
          View,
          { key: c.id, style: styles.tableRow },
          h(Text, { style: [styles.td, cell(cols.addr)] }, c.address),
          h(Text, { style: [styles.tdMuted, cell(cols.src)] }, c.source ?? '—'),
          h(Text, { style: [styles.td, cell(cols.sqm, 'right')] }, c.sqm ? String(c.sqm) : '—'),
          h(Text, { style: [styles.td, cell(cols.price, 'right')] }, formatMXN(c.price)),
          h(Text, { style: [styles.td, cell(cols.ppm, 'right')] }, c.sqm ? formatMXN(c.price / c.sqm) : '—'),
        ),
      ),
      h(Text, { style: styles.note }, `Mediana de ${comps.length} comparable${comps.length > 1 ? 's' : ''}: ${formatMXN(median)}. Capturados por el agente.`),
    ),
  );
}

function projectionSection(pd: PredictiveData | null, isRenta: boolean) {
  if (!pd) return null;
  const box = (label: string, m: PredictiveData['months_6']) =>
    h(
      View,
      { key: label, style: styles.projBox },
      h(Text, { style: styles.projLabel }, label),
      h(Text, { style: styles.projValue }, formatMXN(m.mid)),
      h(
        Text,
        { style: [styles.projChange, { color: m.change_pct >= 0 ? '#059669' : AMBER }] },
        `${m.change_pct >= 0 ? '+' : ''}${m.change_pct.toFixed(1)}%  ·  ${formatMXN(m.low)} – ${formatMXN(m.high)}`,
      ),
    );
  return h(
    View,
    { style: styles.section, wrap: false },
    h(View, { style: styles.sectionHeader }, h(Text, { style: styles.sectionTitle }, isRenta ? 'Proyección de renta' : 'Proyección de valor')),
    h(
      View,
      { style: styles.sectionBody },
      h(View, { style: styles.projRow }, box('A 6 meses', pd.months_6), box('A 12 meses', pd.months_12)),
      pd.recommendation ? h(Text, { style: [styles.bullet, { marginTop: 10 }] }, pd.recommendation) : null,
      ...(pd.risk_factors ?? []).slice(0, 3).map((r, i) => h(Text, { key: `r${i}`, style: styles.bullet }, `•  ${r}`)),
      h(Text, { style: styles.note }, 'Proyección estimada con IA; no garantiza resultados.'),
    ),
  );
}

export function ValuationPDF({ v, agent, comparables }: { v: Valuation; agent: AgentInfo; comparables: Comparable[] }) {
  const isRenta = v.operation_type === 'renta';
  const isComplete = v.status === 'complete';
  const amenities = Array.isArray(v.amenities) ? v.amenities : [];

  return React.createElement(
    Document,
    {
      title: `Valuación — ${v.address}`,
      author: 'ValorAI',
      subject: 'Reporte de Valuación Inmobiliaria',
    },
    React.createElement(
      Page,
      { size: 'A4', style: styles.page },

      // ── Header ────────────────────────────────────────────────────────────
      React.createElement(
        View,
        { style: styles.header },
        React.createElement(
          View,
          { style: styles.headerLeft },
          React.createElement(Text, { style: styles.headerBrand }, 'ValorAI'),
          React.createElement(Text, { style: styles.headerTagline }, 'Reporte de Valuación Inmobiliaria con IA'),
        ),
        React.createElement(
          View,
          { style: styles.headerRight },
          React.createElement(Text, { style: styles.headerDate }, formatDate(v.created_at)),
          React.createElement(
            View,
            { style: styles.headerBadge },
            React.createElement(
              Text,
              { style: styles.headerBadgeText },
              isRenta ? 'Estimación de Renta' : 'Valuación de Venta',
            ),
          ),
        ),
      ),

      // ── Body ──────────────────────────────────────────────────────────────
      React.createElement(
        View,
        { style: styles.body },

        agentBox(agent),

        // Precio estimado
        isComplete && v.price_estimate != null
          ? React.createElement(
              View,
              { style: styles.priceCard },
              React.createElement(
                Text,
                { style: styles.priceLabel },
                isRenta ? 'Renta mensual estimada' : 'Precio estimado de venta',
              ),
              React.createElement(Text, { style: styles.priceMain }, formatMXN(v.price_estimate)),
              isRenta
                ? React.createElement(Text, { style: styles.pricePerMonth }, 'por mes')
                : null,

              // Rango
              React.createElement(
                View,
                { style: styles.priceRow },
                React.createElement(
                  View,
                  { style: styles.priceRangeBox },
                  React.createElement(Text, { style: styles.priceRangeLabel }, isRenta ? 'Renta mínima' : 'Mínimo'),
                  React.createElement(Text, { style: styles.priceRangeValue }, formatMXN(v.price_low!)),
                ),
                React.createElement(
                  View,
                  { style: styles.priceRangeBox },
                  React.createElement(Text, { style: styles.priceRangeLabel }, isRenta ? 'Renta máxima' : 'Máximo'),
                  React.createElement(Text, { style: styles.priceRangeValue }, formatMXN(v.price_high!)),
                ),
              ),

              // Métricas
              React.createElement(
                View,
                { style: styles.metricsRow },
                React.createElement(
                  View,
                  { style: styles.metricBox },
                  React.createElement(Text, { style: styles.metricLabel }, isRenta ? 'Renta/m²/mes' : 'Precio por m²'),
                  React.createElement(Text, { style: styles.metricValue }, formatMXN(v.price_per_sqm!)),
                ),
                isRenta && v.annual_yield_pct != null
                  ? React.createElement(
                      View,
                      { style: styles.metricBox },
                      React.createElement(Text, { style: styles.metricLabel }, 'Rendimiento anual'),
                      React.createElement(Text, { style: styles.metricValue }, `${v.annual_yield_pct.toFixed(1)}%`),
                      React.createElement(Text, { style: styles.metricHint }, 'Rendimiento bruto estimado'),
                    )
                  : null,
                React.createElement(
                  View,
                  { style: styles.metricBox },
                  React.createElement(Text, { style: styles.metricLabel }, 'Confianza IA'),
                  React.createElement(Text, { style: styles.metricValue }, `${v.confidence ?? 0}%`),
                ),
              ),

              // Tendencia
              v.market_trend
                ? React.createElement(
                    View,
                    { style: styles.trendBadge },
                    React.createElement(Text, { style: styles.trendText }, TREND_LABELS[v.market_trend] ?? v.market_trend),
                  )
                : null,
            )
          : null,

        // ── Datos de la propiedad ────────────────────────────────────────
        React.createElement(
          View,
          { style: styles.section },
          React.createElement(
            View,
            { style: styles.sectionHeader },
            React.createElement(Text, { style: styles.sectionTitle }, 'Datos de la Propiedad'),
          ),
          React.createElement(
            View,
            { style: styles.sectionBody },
            React.createElement(
              View,
              { style: styles.dataGrid },
              // Dirección (full width)
              React.createElement(
                View,
                { style: { width: '100%', marginBottom: 8 } },
                React.createElement(Text, { style: styles.dataLabel }, 'Dirección'),
                React.createElement(Text, { style: styles.dataValue }, v.address),
              ),
              React.createElement(
                View,
                { style: styles.dataItem },
                React.createElement(Text, { style: styles.dataLabel }, 'Ciudad'),
                React.createElement(Text, { style: styles.dataValue }, placeName(v.city)),
              ),
              React.createElement(
                View,
                { style: styles.dataItem },
                React.createElement(Text, { style: styles.dataLabel }, 'Estado'),
                React.createElement(Text, { style: styles.dataValue }, placeName(v.state)),
              ),
              React.createElement(
                View,
                { style: styles.dataItem },
                React.createElement(Text, { style: styles.dataLabel }, 'Tipo'),
                React.createElement(Text, { style: styles.dataValue }, capitalize(v.property_type)),
              ),
              React.createElement(
                View,
                { style: styles.dataItem },
                React.createElement(Text, { style: styles.dataLabel }, 'Superficie total'),
                React.createElement(Text, { style: styles.dataValue }, `${v.sqm_total} m²`),
              ),
              v.sqm_built != null
                ? React.createElement(
                    View,
                    { style: styles.dataItem },
                    React.createElement(Text, { style: styles.dataLabel }, 'Sup. construida'),
                    React.createElement(Text, { style: styles.dataValue }, `${v.sqm_built} m²`),
                  )
                : null,
              v.bedrooms != null
                ? React.createElement(
                    View,
                    { style: styles.dataItem },
                    React.createElement(Text, { style: styles.dataLabel }, 'Recámaras'),
                    React.createElement(Text, { style: styles.dataValue }, String(v.bedrooms)),
                  )
                : null,
              v.bathrooms != null
                ? React.createElement(
                    View,
                    { style: styles.dataItem },
                    React.createElement(Text, { style: styles.dataLabel }, 'Baños'),
                    React.createElement(Text, { style: styles.dataValue }, String(v.bathrooms)),
                  )
                : null,
              v.parking != null
                ? React.createElement(
                    View,
                    { style: styles.dataItem },
                    React.createElement(Text, { style: styles.dataLabel }, 'Estacionamientos'),
                    React.createElement(Text, { style: styles.dataValue }, String(v.parking)),
                  )
                : null,
              v.age_years != null
                ? React.createElement(
                    View,
                    { style: styles.dataItem },
                    React.createElement(Text, { style: styles.dataLabel }, 'Antigüedad'),
                    React.createElement(Text, { style: styles.dataValue }, `${v.age_years} años`),
                  )
                : null,
              v.condition
                ? React.createElement(
                    View,
                    { style: styles.dataItem },
                    React.createElement(Text, { style: styles.dataLabel }, 'Condición'),
                    React.createElement(Text, { style: styles.dataValue }, CONDITION_LABELS[v.condition] ?? capitalize(v.condition)),
                  )
                : null,
            ),

            // Amenidades
            amenities.length > 0
              ? React.createElement(
                  View,
                  { style: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: LINE } },
                  React.createElement(Text, { style: { ...styles.dataLabel, marginBottom: 0 } }, 'Amenidades'),
                  React.createElement(
                    View,
                    { style: styles.amenitiesRow },
                    ...amenities.map((a: string) =>
                      React.createElement(
                        View,
                        { key: a, style: styles.amenityPill },
                        React.createElement(Text, { style: styles.amenityText }, a),
                      ),
                    ),
                  ),
                )
              : null,
          ),
        ),

        comparablesSection(comparables, isRenta),
        isComplete ? projectionSection(v.predictive_data, isRenta) : null,

        // ── Descripción IA ────────────────────────────────────────────────
        v.ai_description
          ? React.createElement(
              View,
              { style: styles.section },
              React.createElement(
                View,
                { style: styles.sectionHeader },
                React.createElement(Text, { style: styles.sectionTitle }, 'Descripción para Listing'),
              ),
              React.createElement(
                View,
                { style: styles.sectionBody },
                React.createElement(Text, { style: styles.aiLabel }, 'GENERADO CON IA'),
                React.createElement(Text, { style: styles.descText }, v.ai_description),
              ),
            )
          : null,

        // ── Notas ─────────────────────────────────────────────────────────
        v.notes
          ? React.createElement(
              View,
              { style: styles.section },
              React.createElement(
                View,
                { style: styles.sectionHeader },
                React.createElement(Text, { style: styles.sectionTitle }, 'Notas del Agente'),
              ),
              React.createElement(
                View,
                { style: styles.sectionBody },
                React.createElement(Text, { style: styles.notesText }, v.notes),
              ),
            )
          : null,

        // ── Footer ────────────────────────────────────────────────────────
        React.createElement(
          View,
          { style: styles.footer },
          React.createElement(
            View,
            null,
            React.createElement(Text, { style: styles.footerBrand }, 'ValorAI — valorai.mx'),
            React.createElement(
              Text,
              { style: styles.footerDisclaimer },
              'Este reporte es una estimación generada con inteligencia artificial basada en datos de mercado.\nNo sustituye una valuación profesional certificada.',
            ),
          ),
          React.createElement(
            Text,
            { style: styles.footerLeft },
            `Generado el ${formatDate(new Date().toISOString())}`,
          ),
        ),
      ),
    ),
  );
}

