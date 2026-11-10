/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.supabase.co' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },
  // La landing es HTML estático prerenderizado (scripts/build-landing.mjs).
  async rewrites() {
    return {
      beforeFiles: [{ source: '/', destination: '/landing.html' }],
    };
  },
};

module.exports = nextConfig;
