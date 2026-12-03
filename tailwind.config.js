/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        'limbi-navy': '#0B1D3A',
        'limbi-navy-light': '#132E59',
        'limbi-navy-deep': '#061226',
        'limbi-crimson': '#A81B33',
        'limbi-crimson-bright': '#C41E3A',
        'limbi-gold': '#C59B5F',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
