import type { AppProps } from 'next/app';
import { SessionProvider } from 'next-auth/react';
import { Inter } from 'next/font/google';
import { useRouter } from 'next/router';
import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Analytics } from '@vercel/analytics/react';
import '@/styles/globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export default function App({ Component, pageProps: { session, ...pageProps } }: AppProps) {
  const router = useRouter();

  // Con localeDetection:false Next ignora la cookie NEXT_LOCALE, así que
  // restauramos el idioma guardado (toggle de la app o de la landing) al montar.
  useEffect(() => {
    let saved: string | null = document.cookie.match(/(?:^|;\s*)NEXT_LOCALE=(\w+)/)?.[1] ?? null;
    if (!saved) {
      try { saved = localStorage.getItem('valorai-lang'); } catch {}
    }
    if ((saved === 'es' || saved === 'en') && saved !== router.locale) {
      router.replace(router.asPath, router.asPath, { locale: saved });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <SessionProvider session={session}>
        <div className={inter.variable}>
          {/* Solo entrada: sin esperar a que la página anterior termine de salir */}
          <motion.div
            key={router.pathname}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <Component {...pageProps} />
          </motion.div>
        </div>
      </SessionProvider>
      <Analytics />
    </>
  );
}
