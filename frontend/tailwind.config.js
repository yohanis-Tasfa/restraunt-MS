import defaultTheme from 'tailwindcss/defaultTheme';

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    screens: {
      xs: '480px',
      ...defaultTheme.screens,
    },
    extend: {
      colors: {
        ring: 'rgb(var(--ring) / <alpha-value>)',
        'base-100': 'rgb(var(--base-100) / <alpha-value>)',
        'base-200': 'rgb(var(--base-200) / <alpha-value>)',
        'base-300': 'rgb(var(--base-300) / <alpha-value>)',
        'base-content': 'rgb(var(--base-content) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--rms-surface) / <alpha-value>)',
          muted: 'rgb(var(--rms-surface-muted) / <alpha-value>)',
          border: 'rgb(var(--rms-border) / <alpha-value>)',
          canvas: 'rgb(var(--rms-canvas) / <alpha-value>)',
        },
        primary: {
          DEFAULT: '#00e676',
          foreground: '#032314',
        },
        secondary: {
          DEFAULT: '#f3f4f6',
          foreground: '#1f2937',
        },
        accent: {
          DEFAULT: '#00e676',
          foreground: '#ffffff',
        },
      },
      boxShadow: {
        '2xs': '0 1px 0 0 rgb(0 0 0 / 0.04)',
        xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
      },
      backdropBlur: {
        xs: '3px',
      },
    },
  },
  plugins: [],
};
