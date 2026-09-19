/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.supabase.co' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },
  i18n: {
    locales: ['es', 'en'],
    defaultLocale: 'es',
    localeDetection: false,
  },
  // La landing es HTML estático prerenderizado (scripts/build-landing.mjs).
  async rewrites() {
    return {
      beforeFiles: [
        { source: '/:locale(es|en)', destination: '/landing.html', locale: false },
      ],
    };
  },
};

module.exports = nextConfig;
