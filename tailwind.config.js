/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Primary brand colour — calm deep green
        brand: {
          50: '#F0F7F5',
          100: '#DCEDE8',
          200: '#B9DBD1',
          300: '#8CC2B3',
          400: '#5DA391',
          500: '#3D8774',
          600: '#2C6D5D',
          700: '#25584C',
          800: '#20473E',
          900: '#1C3B34',
          950: '#0E211C',
        },
        // Warm neutral page backgrounds
        sand: {
          50: '#FBFAF7',
          100: '#F5F2EC',
          200: '#EAE4D9',
          300: '#DAD1C1',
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
