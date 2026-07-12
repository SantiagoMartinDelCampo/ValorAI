/**
 * /api/leads/[id]/score
 *
 * POST — Scoreo de lead con IA: Gemini 2.5 Flash analiza el perfil del lead
 * y asigna un score 0-100 con razonamiento.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { getServiceClient } from '@/lib/supabase';
import { checkAndIncrementUsage } from '@/lib/usage';
import { getTextModel, generateJson } from '@/lib/gemini';

const SYSTEM_PROMPT = `Eres un experto en ventas inmobiliarias en México.
Analiza el perfil del lead y asígnale un puntaje de calidad de 0 a 100.

CRITERIOS DE PUNTUACIÓN:
- Presupuesto definido y realista: +20 pts
- Contacto completo (teléfono + email): +15 pts
- Tipo de propiedad específico: +10 pts
- Fuente de alta calidad (referido > web > whatsapp > manual): hasta +15 pts
- Estado activo y avanzado en el pipeline: hasta +20 pts
- Notas detalladas que indican interés real: +10 pts
- Rango de presupuesto amplio (señal de indecisión): -5 pts
- Sin datos de contacto: -15 pts

Devuelve ÚNICAMENTE JSON válido:
{
  "score": <integer 0-100>,
  "label": <"frío" | "tibio" | "caliente" | "muy caliente">,
  "reasoning": <string — 1-2 oraciones explicando el score>,
  "actions": [<string — hasta 2 acciones recomendadas para avanzar este lead>]
}`;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  const locale = req.cookies['NEXT_LOCALE'] === 'en' ? 'en' : 'es';
  const langNote = locale === 'en'
    ? '\n\nIMPORTANT: Write every text field of your response in ENGLISH (numbers and JSON keys unchanged).'
    : '';

  if (req.method !== 'POST') {
    return res.status(405).json({ error: tt('Método no permitido') });
  }

  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: tt('No autenticado') });
  }

  const { id } = req.query as { id: string };
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: tt('ID inválido') });
  }

  let usageResult;
  try {
    usageResult = await checkAndIncrementUsage(session.user.id, 'lead_scoring');
  } catch (err) {
    console.error('[score] Usage check error:', err);
    return res.status(500).json({ error: tt('Error al verificar límite de uso') });
  }
  if (!usageResult.allowed) {
    return res.status(429).json({
      error: tt('Alcanzaste tu límite de {n} scoreos de lead este mes.', { n: usageResult.limit }),
      plan: usageResult.plan,
      limit: usageResult.limit,
      resetAt: usageResult.resetAt,
    });
  }

  const db = getServiceClient();

  const { data: lead, error: fetchError } = await db
    .from('leads')
    .select('*')
    .eq('id', id)
    .eq('user_id', session.user.id)
    .single();

  if (fetchError || !lead) {
    return res.status(404).json({ error: tt('Lead no encontrado') });
  }

  const leadDesc = buildLeadDesc(lead);

  try {
    const scoring = await generateJson(
      getTextModel,
      `${SYSTEM_PROMPT}\n\nLEAD A ANALIZAR:\n\n${leadDesc}${langNote}`,
      { label: 'score' }
    );

    const score = Math.min(100, Math.max(0, Math.round(Number(scoring.score) || 0)));

    const { data: updated, error: updateError } = await db
      .from('leads')
      .update({ score })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      console.error('[score] DB update error:', updateError.message);
      return res.status(500).json({ error: tt('Error al guardar score') });
    }

    return res.status(200).json({
      ok: true,
      score,
      label: scoring.label,
      reasoning: scoring.reasoning,
      actions: scoring.actions ?? [],
      lead: updated,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error desconocido';
    console.error('[score] Gemini error:', msg);
    return res.status(502).json({ error: tt('Error al conectar con el servicio de IA.') });
  }
}

function buildLeadDesc(lead: Record<string, unknown>): string {
  const parts: string[] = [
    `Nombre: ${lead.name}`,
    `Fuente: ${lead.source}`,
    `Estado en pipeline: ${lead.status}`,
    lead.email ? `Email: ${lead.email}` : 'Email: no proporcionado',
    lead.phone ? `Teléfono: ${lead.phone}` : 'Teléfono: no proporcionado',
    lead.property_type ? `Tipo de propiedad buscada: ${lead.property_type}` : 'Tipo de propiedad: no especificado',
  ];

  if (lead.budget_min && lead.budget_max) {
    parts.push(`Presupuesto: $${Number(lead.budget_min).toLocaleString('es-MX')} – $${Number(lead.budget_max).toLocaleString('es-MX')} MXN`);
  } else if (lead.budget_min) {
    parts.push(`Presupuesto mínimo: $${Number(lead.budget_min).toLocaleString('es-MX')} MXN`);
  } else if (lead.budget_max) {
    parts.push(`Presupuesto máximo: $${Number(lead.budget_max).toLocaleString('es-MX')} MXN`);
  } else {
    parts.push('Presupuesto: no definido');
  }

  if (lead.notes) parts.push(`Notas: ${lead.notes}`);

  const createdAt = lead.created_at ? new Date(lead.created_at as string) : null;
  if (createdAt) {
    const daysSince = Math.floor((Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
    parts.push(`Días en el sistema: ${daysSince}`);
  }

  return parts.join('\n');
}
