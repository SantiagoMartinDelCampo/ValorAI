/**
 * lib/api-locale.ts
 * Traducción en API routes según el idioma del usuario (cookie NEXT_LOCALE,
 * escrita por el toggle de idioma). Fallback: español.
 */
import type { NextApiRequest } from 'next';
import { translate, type Locale } from '@/lib/i18n';

export function getReqLocale(req: NextApiRequest): Locale {
  return req.cookies['NEXT_LOCALE'] === 'en' ? 'en' : 'es';
}

export function getReqT(req: NextApiRequest) {
  const locale = getReqLocale(req);
  return (source: string, vars?: Record<string, string | number>) =>
    translate(locale, source, vars);
}
