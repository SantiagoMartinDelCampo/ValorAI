/**
 * Interpolación de textos con {placeholders}.
 *
 *   t('Hola {name}', { name })   // → "Hola Ana"
 */
export function t(source: string, vars?: Record<string, string | number>): string {
  if (!vars) return source;
  let out = source;
  for (const key in vars) {
    out = out.replace(new RegExp(`\\{${key}\\}`, 'g'), String(vars[key]));
  }
  return out;
}

export function useTranslation() {
  return { t };
}
