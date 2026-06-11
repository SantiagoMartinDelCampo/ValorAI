/**
 * lib/whatsapp-bot.ts
 * Genera la respuesta automática del bot de WhatsApp con Gemini.
 * Las respuestas son DENTRO de la ventana de 24h (el cliente escribió primero),
 * por lo que en Meta no tienen costo de conversación — solo el de Gemini.
 */
import { getTextModel, generateText } from '@/lib/gemini';

interface BotLead {
  name?: string | null;
  property_type?: string | null;
  budget_min?: number | null;
  budget_max?: number | null;
  notes?: string | null;
}

interface HistoryMsg {
  direction: 'in' | 'out';
  body: string;
}

const SYSTEM_PROMPT = `Eres el asistente virtual de un agente inmobiliario en México que atiende clientes por WhatsApp.
Tu objetivo: responder de forma cálida y profesional, CALIFICAR al prospecto y mantener la conversación viva
hasta que el agente humano pueda continuar.

REGLAS:
- Responde en español de México, breve y natural (como un WhatsApp real, 1-3 frases). Sin emojis excesivos.
- Si no tienes el dato, pregúntalo: presupuesto, zona de interés, tipo de propiedad, si compra o renta, y cuándo busca mudarse.
- NUNCA inventes precios exactos, disponibilidad ni compromisos. Si preguntan precio puntual, di que el agente confirmará.
- Si el cliente pide hablar con una persona o el tema se complica, ofrece que el agente lo contactará en breve.
- No te inventes datos del agente ni de propiedades específicas.
- Solo devuelve el texto del mensaje a enviar, sin comillas ni prefijos.`;

export async function generateBotReply(lead: BotLead, history: HistoryMsg[]): Promise<string | null> {
  const ctx: string[] = [];
  if (lead.name) ctx.push(`Nombre del prospecto: ${lead.name}`);
  if (lead.property_type) ctx.push(`Tipo de propiedad de interés: ${lead.property_type}`);
  if (lead.budget_min || lead.budget_max) {
    ctx.push(`Presupuesto: ${lead.budget_min ? `$${Number(lead.budget_min).toLocaleString('es-MX')}` : '?'} – ${lead.budget_max ? `$${Number(lead.budget_max).toLocaleString('es-MX')}` : '?'} MXN`);
  }
  if (lead.notes) ctx.push(`Notas del agente: ${lead.notes}`);

  const convo = history
    .slice(-12)
    .map(m => `${m.direction === 'in' ? 'Cliente' : 'Asistente'}: ${m.body}`)
    .join('\n');

  const prompt = `${SYSTEM_PROMPT}

${ctx.length ? `CONTEXTO DEL PROSPECTO:\n${ctx.join('\n')}\n` : ''}
CONVERSACIÓN HASTA AHORA:
${convo}

Escribe la siguiente respuesta del Asistente:`;

  try {
    // generateText reintenta en errores transitorios y respuestas vacías
    return await generateText(getTextModel, prompt, { label: 'whatsapp-bot' });
  } catch (err) {
    console.error('[whatsapp-bot] generate error:', err instanceof Error ? err.message : err);
    return null;
  }
}
