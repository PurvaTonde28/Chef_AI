/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Brand palette: warm terracotta + deep forest + cream
        brand: {
          50:  '#fdf6ee',
          100: '#fae8d1',
          200: '#f5cfa0',
          300: '#eeaf65',
          400: '#e8903a',
          500: '#e2751e',
          600: '#d05c14',
          700: '#ac4513',
          800: '#893817',
          900: '#6f3016',
          950: '#3c1608',
        },
        forest: {
          50:  '#f0faf0',
          100: '#dcf2dc',
          200: '#bce5bc',
          300: '#8fd08f',
          400: '#5bb35b',
          500: '#3a9a3a',
          600: '#2a7a2a',
          700: '#236023',
          800: '#1e4d1e',
          900: '#1a401a',
          950: '#0d230d',
        },
        cream: '#fdfaf5',
        charcoal: '#1c1a17',
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        body: ['"DM Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease-out',
        'slide-up': 'slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'spin-slow': 'spin 3s linear infinite',
        'bounce-subtle': 'bounceSubtle 1.5s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(24px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        bounceSubtle: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-4px)' },
        },
      },
      boxShadow: {
        'warm': '0 4px 24px rgba(226, 117, 30, 0.15)',
        'warm-lg': '0 8px 48px rgba(226, 117, 30, 0.2)',
        'card': '0 2px 16px rgba(28, 26, 23, 0.08)',
        'card-hover': '0 8px 32px rgba(28, 26, 23, 0.15)',
      },
    },
  },
  plugins: [],
}
