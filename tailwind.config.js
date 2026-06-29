/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}', // ← important!
  ],

  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        background: '#ffffff',
        primary: '#133186',
        main: '#005ec4',
        'primary-foreground': '#ffffff',
        secondary: '#f1f5f9',
        'secondary-foreground': '#0f172a',
        muted: '#f8fafc',
        'muted-foreground': '#64748b',
        accent: '#e0e7ff',
        'accent-foreground': '#1e3a8a',
        destructive: '#dc2626',
        'destructive-foreground': '#ffffff',
        border: '#e2e8f0',
        input: 'transparent',
        'input-background': '#f8fafc',
        'switch-background': '#cbd5e1',
      },
      fontFamily: {
        cabinet: ['Cabinet'],
        'cabinet-medium': ['Cabinet-Medium'],
        'cabinet-bold': ['Cabinet-Bold'],
        'cabinet-extrabold': ['Cabinet-ExtraBold'],
        'cabinet-black': ['Cabinet-Black'],
        sans: ['Nunito'],
        'n-medium': ['NunitoMedium'],
        'n-semibold': ['NunitoSemiBold'],
        'n-bold': ['NunitoBold'],
        'n-extrabold': ['NunitoExtraBold'],
        'n-black': ['NunitoBlack'],
        header: ['MontserratBlack'],
      },
    },
  },
  plugins: [],
};
