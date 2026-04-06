/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cyan: {
          glow: '#00f0ff',
        },
        panel: {
          bg: 'rgba(0, 12, 20, 0.75)',
          border: 'rgba(0, 240, 255, 0.08)',
          'border-hi': 'rgba(0, 240, 255, 0.20)',
        },
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', '"Fira Code"', 'Consolas', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s ease-in-out infinite',
        'scan-line': 'scan 8s linear infinite',
        'flicker': 'flicker 4s ease-in-out infinite',
        'fade-in': 'fadeIn 0.3s ease-out',
      },
      keyframes: {
        scan: {
          '0%': { top: '-4%' },
          '100%': { top: '104%' },
        },
        flicker: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.97' },
          '53%': { opacity: '1' },
          '55%': { opacity: '0.94' },
          '57%': { opacity: '1' },
        },
        fadeIn: {
          from: { opacity: '0', transform: 'translateY(4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
