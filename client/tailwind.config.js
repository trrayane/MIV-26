/** @type {import('tailwindcss').Config} */
export default {
  future: { hoverOnlyWhenSupported: true }, // no hover style stuck after a tap on phones
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'rgb(var(--color-canvas) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        hair: 'rgb(var(--color-hair) / <alpha-value>)',
        accent: {
          DEFAULT: 'rgb(var(--color-accent) / <alpha-value>)',
          soft: 'rgb(var(--color-accent-soft) / <alpha-value>)',
          deep: 'rgb(var(--color-accent-deep) / <alpha-value>)',
        },
        'on-accent': 'rgb(var(--color-on-accent) / <alpha-value>)',
        note: 'rgb(var(--color-note) / <alpha-value>)',
        danger: 'rgb(var(--color-danger) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['"Shantell Sans Variable"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        lift: '0 12px 32px -12px rgb(0 0 0 / .28)', // floating layers only
      },
    },
  },
  plugins: [],
};
