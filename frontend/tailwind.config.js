/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          orange:          '#F97316',
          'orange-dark':   '#EA6A0A',
          'orange-light':  '#FED7AA',
          charcoal:        '#1C1C1E',
          'charcoal-light':'#2C2C2E',
          'charcoal-mid':  '#3A3A3C',
          gray:            '#6B7280',
          'gray-light':    '#EEF0F2', // concrete: the page background
          'gray-mid':      '#DFE3E8',
          steel:           '#4A6785',
          stock:           '#2E9B6A',
          alert:           '#D64535',
        }
      },
      fontFamily: {
        sans:    ['DM Sans', 'sans-serif'],
        display: ['Barlow Condensed', 'sans-serif'],
        mono:    ['JetBrains Mono', 'monospace'],
      },
      keyframes: {
        fadeIn: {
          '0%':   { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'none' },
        },
      },
      animation: {
        fadeIn: 'fadeIn 0.25s ease-out',
      },
    },
  },
  plugins: [],
};
