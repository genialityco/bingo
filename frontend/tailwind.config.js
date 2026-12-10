/** @type {import('tailwindcss').Config} */

const withMT = require("@material-tailwind/react/utils/withMT");

module.exports = withMT({
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  safelist: ["grid-cols-3", "grid-cols-4", "grid-cols-5"],
  theme: {
    extend: {
      keyframes: {
        "pulse-infinite": {
          "0%, 100%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.05)" },
        },
        // Destello que cruza la última balota del tablero (pantalla del anfitrión).
        shine: {
          "0%": { transform: "translateX(-150%) skewX(-20deg)" },
          "45%, 100%": { transform: "translateX(250%) skewX(-20deg)" },
        },
        "mark-in": {
          from: { transform: "scale(0)", opacity: "0" },
          to: { transform: "scale(1)", opacity: "1" },
        },
        "mark-out": {
          from: { transform: "scale(1)", opacity: "1" },
          to: { transform: "scale(0)", opacity: "0" },
        },
        "mark-opacity": {
          from: { transform: "scale(0)", opacity: "0" },
          to: { transform: "scale(1)", opacity: "0.7" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
      },
      animation: {
        "pulse-infinite":
          "pulse-infinite 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        shine: "shine 2.6s ease-in-out infinite",
        "mark-in": "mark-in 0.5s ease-in-out forwards",
        "mark-out": "mark-out 0.5s ease-in-out forwards",
        "mark-opacity": "mark-opacity 0.5s ease-in-out forwards",
        "fade-in": "fade-in 0.3s ease-in-out",
      },
      colors: {
        blue: {
          50: "#eff6ff",
          100: "#dbeafe",
          200: "#bfdbfe",
        },
      },
    },
  },
  plugins: [require("@tailwindcss/forms")],
});
