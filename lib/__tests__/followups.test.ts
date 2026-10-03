import { describe, expect, it } from 'vitest';
import { sanitizeAiFollowUp } from '@/lib/followups-ai';
import { renderStep, FOLLOWUP_SEQUENCE } from '@/lib/followups';


const GOOD =
  'Hola Andrea, gracias por tu interés en la casa. Para ayudarte mejor, ¿me cuentas en qué zona te gustaría buscar? Quedo atento. Luis Pérez · Tel. 3312345678';

describe('sanitizeAiFollowUp', () => {
  it('acepta un cuerpo normal', () => {
    expect(sanitizeAiFollowUp(GOOD)).toBe(GOOD);
  });

  it('limpia comillas, prefijos y markdown', () => {
    const out = sanitizeAiFollowUp(`"Asunto: hola\n**${GOOD}**"`);
    expect(out).toBe(GOOD);
  });

  it.each([
    ['muy corto', 'Hola, ¿qué tal?'],
    ['con enlaces', `${GOOD} https://ejemplo.com/oferta`],
    ['con placeholders', 'Hola [Nombre], gracias por tu interés en nuestras propiedades. Quedo atento a tus comentarios y dudas.'],
    ['demasiado largo', 'a'.repeat(800)],
  ])('rechaza texto %s', (_label, text) => {
    expect(sanitizeAiFollowUp(text)).toBeNull();
  });
});

describe('plantilla de respaldo', () => {
  it('rellena nombre y agente', () => {
    const { body } = renderStep(FOLLOWUP_SEQUENCE[0], { name: 'Andrea López', agentName: 'Luis' });
    expect(body).toContain('Hola Andrea');
    expect(body).toContain('Luis');
  });
});

describe('email helpers', () => {
  it('escapa HTML', async () => {
    const { escapeHtml } = await import('@/lib/email');
    expect(escapeHtml(`<img src=x onerror="alert('x')">&`)).toBe('&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;');
  });

  it('arma el remitente con el nombre del agente', async () => {
    const { senderWithName } = await import('@/lib/email');
    expect(senderWithName('ValorAI <hola@valorai.mx>', 'Luis Pérez')).toBe('Luis Pérez vía ValorAI <hola@valorai.mx>');
    expect(senderWithName('ValorAI <hola@valorai.mx>', 'Luis <x>')).toBe('Luis x vía ValorAI <hola@valorai.mx>');
    expect(senderWithName('ValorAI <hola@valorai.mx>', null)).toBe('ValorAI <hola@valorai.mx>');
  });
});
