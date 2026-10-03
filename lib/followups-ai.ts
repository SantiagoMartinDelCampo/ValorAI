/**
 * lib/followups-ai.ts
 * Redacta cada paso del follow-up con IA según el contexto del lead.
 * Si la IA falla o devuelve algo dudoso, se usa la plantilla fija (renderStep):
 * un follow-up nunca se pierde por un error del modelo.
 */
import { generateText, getTextModel } from '@/lib/gemini';
import { renderStep, type FollowUpStep } from '@/lib/followups';

export interface FollowUpLead {
  name?: string | null;
  source?: string | null;
  property_type?: string | null;
  budget_min?: number | null;
  budget_max?: number | null;
  notes?: string | null;
}

export interface FollowUpAgent {
  name?: string | null;
  phone?: string | null;
  company?: string | null;
}

const MAX_BODY_CHARS = 700;

const STEP_GOAL = [
  'Primer contacto: agradece su interés y pregunta una sola cosa concreta para entender qué busca.',
  'Segundo contacto: retoma sin presionar y ofrece una acción fácil (compartir opciones o agendar una llamada corta).',
  'Último contacto: cierra con amabilidad, deja la puerta abierta y no insistas.',
];

const SYSTEM_PROMPT = `Eres un agente inmobiliario en México escribiendo un correo breve de seguimiento a un prospecto.

REGLAS:
- Español de México, cálido y profesional. Entre 2 y 4 frases, texto plano (sin markdown, sin listas, sin emojis).
- Usa solo los datos del contexto. NUNCA inventes propiedades, precios, direcciones, disponibilidad ni citas.
- Si conoces el tipo de propiedad o el presupuesto, menciónalos de forma natural; si no, no los menciones.
- No incluyas enlaces ni asunto. Devuelve únicamente el cuerpo del mensaje.
- Cierra con una sola frase de despedida y la firma indicada.`;

/** Quita comillas, prefijos tipo "Asunto:" y espacios; devuelve null si el texto no es seguro de enviar. */
export function sanitizeAiFollowUp(raw: string): string | null {
  let text = raw
    .replace(/^```[a-z]*\n?|```$/gim, '')
    .replace(/^["“”]+|["“”]+$/g, '')
    .replace(/^(asunto|subject|cuerpo)\s*:.*$/gim, '')
    .replace(/\*\*|__|^#+\s*/gm, '')
    .trim();

  text = text.replace(/\n{3,}/g, '\n\n');

  if (text.length < 40 || text.length > MAX_BODY_CHARS) return null;
  if (/https?:\/\/|www\./i.test(text)) return null;
  if (/\[[^\]]+\]/.test(text)) return null; // placeholders sin rellenar: [Nombre], [Tu teléfono]…
  return text;
}

function leadContext(lead: FollowUpLead): string {
  const rows: string[] = [];
  const firstName = lead.name?.trim().split(' ')[0];
  if (firstName) rows.push(`Nombre del prospecto: ${firstName}`);
  if (lead.property_type) rows.push(`Tipo de propiedad de interés: ${lead.property_type}`);
  if (lead.budget_min || lead.budget_max) {
    const fmt = (n?: number | null) => (n ? `$${Number(n).toLocaleString('es-MX')}` : '?');
    rows.push(`Presupuesto: ${fmt(lead.budget_min)} – ${fmt(lead.budget_max)} MXN`);
  }
  if (lead.source) rows.push(`Cómo llegó: ${lead.source}`);
  if (lead.notes) rows.push(`Notas del agente: ${lead.notes.slice(0, 400)}`);
  return rows.join('\n');
}

export async function composeFollowUp(
  step: FollowUpStep,
  stepIndex: number,
  lead: FollowUpLead,
  agent: FollowUpAgent,
): Promise<{ subject: string; body: string; ai: boolean }> {
  const fallback = renderStep(step, { name: lead.name, agentName: agent.name });
  const signature = [agent.name, agent.company, agent.phone && `Tel. ${agent.phone}`].filter(Boolean).join(' · ') || 'Tu asesor inmobiliario';

  const prompt = `${SYSTEM_PROMPT}

OBJETIVO DE ESTE MENSAJE (paso ${stepIndex + 1} de 3): ${STEP_GOAL[stepIndex] ?? STEP_GOAL[0]}

CONTEXTO:
${leadContext(lead) || 'Sin datos adicionales del prospecto.'}

FIRMA (úsala tal cual al final): ${signature}

Escribe el cuerpo del correo:`;

  try {
    const text = sanitizeAiFollowUp(await generateText(getTextModel, prompt, { label: 'follow-up', attempts: 2 }));
    if (text) return { subject: fallback.subject, body: text, ai: true };
  } catch (err) {
    console.error('[follow-up-ai]', err instanceof Error ? err.message : err);
  }
  return { ...fallback, ai: false };
}
