/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bullish: '#ef4444',
        bearish: '#22c55e',
        neutral: '#6b7280',
        dark: {
          900: '#0f1117',
          800: '#1a1d27',
          700: '#252836',
          600: '#2f3342',
        }
      }
    },
  },
  plugins: [],
}
