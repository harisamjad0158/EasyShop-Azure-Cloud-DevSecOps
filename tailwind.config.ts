import type { Config } from 'tailwindcss';

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: ['class'],
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        page: token('page'), surface: token('surface'), card: token('card'), line: token('line'),
        ink: token('ink'), muted: token('muted'), accent: token('accent'), 'accent-text': token('accent-text'),
        bar: token('bar'), danger: token('danger'), success: token('success'),
      },
      fontFamily: { sans: ['"Outfit Variable"', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 8px 28px -12px rgb(17 24 39 / 0.28)' },
      keyframes: {
        'slide-in': { from: { transform: 'translateX(100%)' }, to: { transform: 'none' } },
        'fade-up': { from: { opacity: '0', transform: 'translateY(10px)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: { 'slide-in': 'slide-in .25s ease-out', 'fade-up': 'fade-up .35s ease-out both' },
    },
  },
} satisfies Config;
