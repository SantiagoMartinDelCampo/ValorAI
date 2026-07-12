import { useRouter } from 'next/router';
import { Languages } from 'lucide-react';

export default function LanguageToggle({ className }: { className?: string }) {
  const router = useRouter();
  const next = router.locale === 'en' ? 'es' : 'en';

  function switchLocale() {
    // NEXT_LOCALE la lee _app.tsx al montar; valorai-lang la comparte la landing
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000; samesite=lax`;
    try { localStorage.setItem('valorai-lang', next); } catch {}
    router.push(router.asPath, router.asPath, { locale: next });
  }

  return (
    <button
      onClick={switchLocale}
      aria-label={next === 'en' ? 'Switch to English' : 'Cambiar a Español'}
      className={
        className ??
        'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-muted hover:text-ink hover:bg-soft transition-colors'
      }
    >
      <Languages className="w-4 h-4" />
      {next.toUpperCase()}
    </button>
  );
}
