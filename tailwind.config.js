/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'reader-bg': '#f5f5f5',
        'reader-bg-dark': '#1a1a2e',
        'reader-page': '#ffffff',
        'reader-page-dark': '#2d2d44',
        'reader-text': '#1a1a1a',
        'reader-text-dark': '#e0e0e0',
        'accent': '#3b82f6',
        'accent-hover': '#2563eb',
      },
    },
  },
  plugins: [],
}
