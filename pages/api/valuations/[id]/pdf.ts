/**
 * GET /api/valuations/[id]/pdf
 * Genera y devuelve un reporte PDF de la valuación.
 * Requiere sesión autenticada y ownership de la valuación.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { getServiceClient } from '@/lib/supabase';
import { checkAndIncrementUsage } from '@/lib/usage';
import { renderToBuffer } from '@react-pdf/renderer';
import React from 'react';
import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
  Font,
} from '@react-pdf/renderer';
import type { Valuation } from '@/lib/types';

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
  alza: 'Mercado en alza ↗',
  estable: 'Mercado estable →',
  baja: 'Mercado a la baja ↘',
};

// ─── Estilos PDF ─────────────────────────────────────────────────────────────

const GREEN = '#10B981';
const GREEN_SOFT = '#ECFDF5';
const INK = '#111827';
const MUTED = '#6B7280';
const LINE = '#E5E7EB';
const SOFT = '#F9FAFB';
const WHITE = '#FFFFFF';

const styles = StyleSheet.create({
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

function ValuationPDF({ v }: { v: Valuation }) {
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
              isRenta ? '🔑 Estimación de Renta' : '🏷️ Valuación de Venta',
            ),
          ),
        ),
      ),

      // ── Body ──────────────────────────────────────────────────────────────
      React.createElement(
        View,
        { style: styles.body },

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
                React.createElement(Text, { style: styles.dataValue }, v.city),
              ),
              React.createElement(
                View,
                { style: styles.dataItem },
                React.createElement(Text, { style: styles.dataLabel }, 'Estado'),
                React.createElement(Text, { style: styles.dataValue }, v.state),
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
                React.createElement(Text, { style: styles.aiLabel }, '◈ Generado con IA'),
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

// ─── Handler ──────────────────────────────────────────────────────────────────

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ error: 'No autorizado' });
  }

  const { id } = req.query as { id: string };
  if (!id) return res.status(400).json({ error: 'ID requerido' });

  try {
    const db = getServiceClient();
    const { data: valuation, error } = await db
      .from('valuations')
      .select('*')
      .eq('id', id)
      .eq('user_id', session.user.id)
      .single();

    if (error || !valuation) {
      return res.status(404).json({ error: 'Valuación no encontrada' });
    }

    // Verificar límite de reportes PDF del plan (incrementa atómicamente)
    const usageCheck = await checkAndIncrementUsage(session.user.id, 'pdf_reports');
    if (!usageCheck.allowed) {
      return res.status(429).json({
        error: 'Límite de reportes PDF alcanzado',
        limit: usageCheck.limit,
        plan: usageCheck.plan,
        resetAt: usageCheck.resetAt,
      });
    }

    // Normalizar el campo photos
    const normalizedValuation: Valuation = {
      ...valuation,
      photos: Array.isArray(valuation.photos) ? valuation.photos : [],
    };

    // Generar PDF en buffer
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pdfBuffer = await renderToBuffer(
      React.createElement(ValuationPDF, { v: normalizedValuation }) as any,
    );

    // Nombre de archivo seguro
    const safeCity = (valuation.city as string).replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\s]/g, '').trim().replace(/\s+/g, '_');
    const safeType = valuation.property_type as string;
    const filename = `ValorAI_${safeType}_${safeCity}_${id.slice(0, 8)}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Cache-Control', 'no-store');

    return res.status(200).end(pdfBuffer);
  } catch (err) {
    console.error('[pdf] Error generating PDF:', err);
    return res.status(500).json({ error: 'Error al generar PDF' });
  }
}
