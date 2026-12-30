/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Primary brand colour — temple maroon
        brand: {
          50: '#FBF3F1',
          100: '#F6E1DC',
          200: '#ECC2B8',
          300: '#DB9787',
          400: '#C46552',
          500: '#A8402F',
          600: '#8E2E22',
          700: '#7A2018',
          800: '#641A15',
          900: '#4F1613',
          950: '#2B0B0A',
        },
        // Warm neutral page backgrounds
        sand: {
          50: '#FFF9EE',
          100: '#FBF0DC',
          200: '#F1E0C0',
          300: '#E2CA9C',
        },
        // Highlight colour, used sparingly
        sun: {
          50: '#FEF8EC',
          100: '#FDF1DA',
          200: '#FAE3B6',
          300: '#F6CD7F',
          400: '#F2B84B',
          500: '#E9A23B',
          700: '#A8661A',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'Georgia', 'serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(28, 25, 23, 0.04), 0 4px 16px -4px rgba(28, 25, 23, 0.06)',
        lift: '0 2px 4px rgba(28, 25, 23, 0.04), 0 16px 40px -12px rgba(28, 25, 23, 0.16)',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        toastIn: {
          '0%': { opacity: '0', transform: 'translateY(8px) scale(0.98)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-out',
        'slide-up': 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        'toast-in': 'toastIn 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
};
