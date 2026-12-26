/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class', // dark mode toggled by adding .dark on <html>
  theme: {
    extend: {
      fontFamily: { sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
      colors: {
        // Berry Plum + Apricot palette (see src/index.css for the CSS-variable source of truth)
        plum: {
          50: '#fdf3f8', 100: '#fbe6f0', 200: '#f6c9dd', 300: '#eda3c4',
          400: '#d06ba8', 500: '#b84e8c', 600: '#a12c6e', 700: '#7c2358',
          800: '#5e1a44', 900: '#3d1130', 950: '#140812',
        },
        apricot: {
          50: '#fff7f2', 100: '#ffe9db', 200: '#ffd3b8', 300: '#ffb287',
          400: '#ffa06e', 500: '#f28c5a', 600: '#e56f3d', 700: '#c8552a',
          800: '#a84a22', 900: '#7a3315',
        },
        cream: '#fdf6f8',
      },
      boxShadow: {
        pop: '0 14px 34px rgba(229,111,61,.35), 0 3px 0 #c8552a',
        plumglow: '0 14px 34px rgba(124,35,88,.35), 0 3px 0 #4e1536',
        soft: '0 10px 30px rgba(124,35,88,.12)',
      },
    },
  },
  plugins: [],
}
