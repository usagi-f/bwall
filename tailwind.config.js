/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        matrix: {
          black: "#0d0d0d",
          green: "#00ff41",
          "green-dark": "#008f11",
          "green-light": "#39ff14",
          cyan: "#00ffff",
          "cyan-dark": "#00b3b3",
        },
      },
    },
  },
  plugins: [],
};
