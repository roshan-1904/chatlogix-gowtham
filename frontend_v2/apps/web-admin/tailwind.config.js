const designTokens = require('@chatlogix/design-tokens/tailwind');

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
    '../../packages/ui/src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    ...designTokens.theme,
    extend: {
      ...designTokens.theme.extend,
      fontFamily: {
        ...designTokens.theme.extend.fontFamily,
        sans: ['Poppins', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

