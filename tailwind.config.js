/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    "./public/index.html",         // CRA uses this for root HTML
    "./src/**/*.{js,jsx,ts,tsx}",  // All React component files
  ],
  theme: {
    extend: {
      colors: {
        diu: {
          navy: "#1B365D",
          "navy-dark": "#132744",
          emerald: "#007B3E",
          "emerald-dark": "#006332",
          gold: "#C8962E",
          paper: "#F8FAFC",
          ink: "#0F172A",
        },
      },
      fontFamily: {
        sans: ["'Plus Jakarta Sans'", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["'Source Serif 4'", "ui-serif", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
}

