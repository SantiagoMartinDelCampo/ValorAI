/**
 * lib/followups.ts
 * Definición de la secuencia de follow-up automático.
 * Plantillas deterministas (sin IA) — confiables y sin costo de tokens.
 * {nombre} y {agente} se interpolan al enviar.
 */
export interface FollowUpStep {
  dayOffset: number;   // días desde el enrolamiento
  subject: string;     // asunto (email)
  body: string;        // cuerpo del mensaje
}

export const FOLLOWUP_SEQUENCE: FollowUpStep[] = [
  {
    dayOffset: 1,
    subject: '¿Te ayudo a encontrar tu propiedad?',
    body: 'Hola {nombre}, gracias por tu interés. Soy {agente} y con gusto te ayudo a encontrar la propiedad ideal. ¿Me cuentas un poco más de lo que buscas (zona, presupuesto, tipo)? Estoy a tus órdenes.',
  },
  {
    dayOffset: 3,
    subject: 'Sigo a tus órdenes',
    body: 'Hola {nombre}, ¿ya tuviste oportunidad de pensar en tu búsqueda? Tengo varias opciones que podrían interesarte. Si me confirmas qué buscas, te las comparto de inmediato. — {agente}',
  },
  {
    dayOffset: 7,
    subject: 'Una última nota',
    body: 'Hola {nombre}, no quiero insistir de más. Si sigues interesado en encontrar tu próxima propiedad, aquí estoy cuando me necesites. ¿Cuándo te gustaría platicar? — {agente}',
  },
];

export function renderStep(step: FollowUpStep, vars: { name?: string | null; agentName?: string | null }): { subject: string; body: string } {
  const nombre = (vars.name?.trim().split(' ')[0]) || 'qué tal';
  const agente = vars.agentName?.trim() || 'tu asesor de ValorAI';
  const fill = (s: string) => s.replace(/\{nombre\}/g, nombre).replace(/\{agente\}/g, agente);
  return { subject: fill(step.subject), body: fill(step.body) };
}
