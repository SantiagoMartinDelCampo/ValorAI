import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        green: {
          DEFAULT: 'var(--green)',
          deep: 'var(--green-deep)',
          soft: 'var(--green-soft)',
          line: 'var(--green-line)',
        },
        ink: 'var(--ink)',
        soft: 'var(--soft)',
        card: 'var(--card)',
        muted: 'var(--muted)',
        line: 'var(--line)',
        'line-strong': 'var(--line-strong)',
      },
      fontFamily: {
        sans: ['Microsoft Sans Serif', 'MS Sans Serif', 'Tahoma', 'Geneva', 'Arial', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '12px',
        sm: '8px',
        xl: '12px',
        '2xl': '16px',
        full: '9999px',
      },
      boxShadow: {
        sm: '0 1px 2px rgba(9,9,11,0.04)',
        md: '0 4px 16px rgba(9,9,11,0.06)',
        lg: '0 12px 32px rgba(9,9,11,0.08)',
        pop: '0 30px 80px -20px rgba(9,9,11,0.35)',
      },
    },
  },
  plugins: [],
};

export default config;
