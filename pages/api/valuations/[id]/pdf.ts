/**
 * GET /api/valuations/[id]/pdf
 * Genera y devuelve un reporte PDF de la valuación.
 * Requiere sesión autenticada y ownership de la valuación.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { getServiceClient } from '@/lib/supabase';
import { checkAndIncrementUsage } from '@/lib/usage';
import { renderToBuffer } from '@react-pdf/renderer';
import React from 'react';
import { ValuationPDF } from '@/lib/valuation-pdf';
import type { Comparable, Valuation } from '@/lib/types';

// ─── Handler ──────────────────────────────────────────────────────────────────

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: tt('No autorizado') });
  }

  const { id } = req.query as { id: string };
  if (!id) return res.status(400).json({ error: tt('ID requerido') });

  try {
    const db = getServiceClient();
    const { data: valuation, error } = await db
      .from('valuations')
      .select('*')
      .eq('id', id)
      .eq('user_id', session.user.id)
      .single();

    if (error || !valuation) {
      return res.status(404).json({ error: tt('Valuación no encontrada') });
    }

    // Verificar límite de reportes PDF del plan (incrementa atómicamente)
    const usageCheck = await checkAndIncrementUsage(session.user.id, 'pdf_reports');
    if (!usageCheck.allowed) {
      return res.status(429).json({
        error: tt('Límite de reportes PDF alcanzado'),
        limit: usageCheck.limit,
        plan: usageCheck.plan,
        resetAt: usageCheck.resetAt,
      });
    }

    const [{ data: agent }, { data: comps }] = await Promise.all([
      db.from('users').select('name, email, phone, company, city').eq('id', session.user.id).single(),
      db.from('comparables').select('*').eq('valuation_id', id).eq('user_id', session.user.id).order('created_at', { ascending: true }),
    ]);

    // Normalizar el campo photos
    const normalizedValuation: Valuation = {
      ...valuation,
      photos: Array.isArray(valuation.photos) ? valuation.photos : [],
    };

    // Generar PDF en buffer
    const pdfBuffer = await renderToBuffer(
      React.createElement(ValuationPDF, { v: normalizedValuation, agent: agent ?? {}, comparables: (comps ?? []) as Comparable[] }) as any,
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
    return res.status(500).json({ error: tt('Error al generar PDF') });
  }
}
