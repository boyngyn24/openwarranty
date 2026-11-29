/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        sans: ['"DM Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Menlo', 'monospace'],
      },
      colors: {
        canvas: '#F5F7FB',
        ink: { DEFAULT: '#0F1A33', soft: '#51607C', mute: '#8591A8' },
        navy: { DEFAULT: '#2F5BEA', hover: '#2449C4' },
        line: '#E5E9F2',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,26,51,0.04), 0 8px 24px -14px rgba(15,26,51,0.10)',
      },
    },
  },
  plugins: [],
}
