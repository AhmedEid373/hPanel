/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cyber: {
          50:  '#faf9f7',
          100: '#f5f2ee',
          300: '#e8e3db',
          400: '#ede9e3',
          500: '#e8e3db',
          600: '#d4cfc8',
          700: '#b0aba4',
          900: '#6b6660',
        },
        surface: {
          950: '#080808',
          900: '#111111',
          800: '#191919',
          750: '#1e1e1e',
          700: '#242424',
          600: '#2e2e2e',
          500: '#3a3a3a',
          400: '#4a4a4a',
        }
      },
      boxShadow: {
        'cyber': '0 0 20px rgba(237,233,227,0.06), 0 0 40px rgba(237,233,227,0.02)',
        'cyber-sm': '0 0 10px rgba(237,233,227,0.08)',
        'cyber-inner': 'inset 0 1px 0 rgba(237,233,227,0.06)',
      },
    },
  },
  plugins: [],
}
