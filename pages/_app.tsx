import type { AppProps } from 'next/app';
import { SessionProvider } from 'next-auth/react';
import Head from 'next/head';
import { Inter } from 'next/font/google';
import { useRouter } from 'next/router';
import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Analytics } from '@vercel/analytics/react';
import '@/styles/globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

// Script que se ejecuta ANTES de que React hidrate — evita flash de tema incorrecto
const themeScript = `
  (function() {
    try {
      var stored = localStorage.getItem('valorai-theme');
      var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (stored === 'dark' || (!stored && prefersDark)) {
        document.documentElement.classList.add('dark');
      }
    } catch(e) {}
  })();
`;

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
      <Head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </Head>
      <SessionProvider session={session}>
        <div className={inter.variable}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={router.pathname}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
            >
              <Component {...pageProps} />
            </motion.div>
          </AnimatePresence>
        </div>
      </SessionProvider>
      <Analytics />
    </>
  );
}
