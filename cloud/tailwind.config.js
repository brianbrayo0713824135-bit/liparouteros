/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#030712',
          800: '#0b1120',
          700: '#10182a',
        },
        emerald: {
          400: '#34d399',
          500: '#10b981',
        },
        cyan: {
          400: '#22d3ee',
        },
        slate: {
          950: '#020623',
        },
      },
    },
  },
  plugins: [],
};
