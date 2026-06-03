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
      },
      fontFamily: {
        sans: ['Microsoft Sans Serif', 'MS Sans Serif', 'Tahoma', 'Geneva', 'Arial', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '12px',
        sm: '8px',
        full: '9999px',
      },
      boxShadow: {
        sm: '0 1px 2px rgba(10,15,13,0.04)',
        md: '0 4px 16px rgba(10,15,13,0.06)',
        lg: '0 12px 32px rgba(10,15,13,0.08)',
      },
    },
  },
  plugins: [],
};

export default config;
