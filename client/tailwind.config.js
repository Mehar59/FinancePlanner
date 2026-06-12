export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: '#142033',
        blue: '#2563eb',
        blueDark: '#1d4ed8',
        teal: '#0f766e',
        mint: '#dff7ef',
        amber: '#d97706',
        surface: 'var(--surface)',
        surfaceAlt: 'var(--surface-alt)',
        border: 'var(--border)',
      },
    },
  },
  plugins: [],
};
