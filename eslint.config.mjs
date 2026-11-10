import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';

export default defineConfig([
  ...nextVitals,
  {
    // Regla nueva de eslint-plugin-react-hooks v7 (React Compiler). Avisa sin bloquear
    // mientras se migran los fetch-en-effect existentes.
    rules: { 'react-hooks/set-state-in-effect': 'warn' },
  },
  {
    // La landing es HTML estático compilado con esbuild, no una página de Next.
    files: ['landing/**'],
    rules: { '@next/next/no-html-link-for-pages': 'off' },
  },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'public/**']),
]);
