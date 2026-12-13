import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './popup.html', './src/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif']
      },
      colors: {
        surface: 'var(--bg-surface)',
        card: 'var(--bg-card)',
        elevated: 'var(--bg-elevated)',
        accent: 'var(--accent)',
        'accent-hover': 'var(--accent-hover)'
      },
      borderColor: {
        subtle: 'var(--border-subtle)',
        strong: 'var(--border-strong)'
      },
      textColor: {
        primary: 'var(--text-primary)',
        secondary: 'var(--text-secondary)',
        muted: 'var(--text-muted)'
      },
      boxShadow: {
        glass: '0 8px 32px -8px rgba(0, 0, 0, 0.28)',
        card: '0 4px 20px -4px rgba(0, 0, 0, 0.16)'
      }
    }
  },
  plugins: []
} satisfies Config;
