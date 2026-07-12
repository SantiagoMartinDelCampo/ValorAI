import { useRouter } from 'next/router';
import en from './i18n/en';

export type Locale = 'es' | 'en';

const DICTIONARIES: Record<string, Record<string, string>> = { en };

/**
 * gettext-style translation.
 *
 * The Spanish copy is the source of truth and doubles as the lookup key, so the
 * `es` locale always renders the literal text and any missing `en` entry falls
 * back to Spanish instead of breaking the UI.
 *
 *   const { t } = useTranslation();
 *   t('Nueva valuación')               // → "New valuation" under /en
 *   t('Hola {name}', { name })         // interpolation with {placeholders}
 */
export function translate(
  locale: string | undefined,
  source: string,
  vars?: Record<string, string | number>
): string {
  const dict = locale ? DICTIONARIES[locale] : undefined;
  let out = dict?.[source] ?? source;
  if (vars) {
    for (const key in vars) {
      out = out.replace(new RegExp(`\\{${key}\\}`, 'g'), String(vars[key]));
    }
  }
  return out;
}

export function useTranslation() {
  const { locale } = useRouter();
  const t = (source: string, vars?: Record<string, string | number>) =>
    translate(locale, source, vars);
  return { t, locale: (locale as Locale) ?? 'es' };
}
