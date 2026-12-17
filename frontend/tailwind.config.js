/** @type {import('tailwindcss').Config} */

const withMT = require("@material-tailwind/react/utils/withMT");

module.exports = withMT({
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  safelist: ["grid-cols-3", "grid-cols-4", "grid-cols-5"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Poppins", "system-ui", "sans-serif"],
        display: ["Unbounded", "Poppins", "system-ui", "sans-serif"],
      },
      // Kinemo usa esquinas rectas: las clases rounded-* quedan casi sin radio
      // (rounded-full se conserva para balotas, avatares y etiquetas).
      borderRadius: {
        md: "2px",
        lg: "2px",
        xl: "3px",
        "2xl": "4px",
        "3xl": "4px",
      },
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
        // Balotas del fondo animado (StageAnimation): cruzan la pantalla de abajo arriba.
        "stage-rise": {
          from: { transform: "translate3d(0, 0, 0) rotate(-25deg)" },
          "50%": { transform: "translate3d(4vmin, calc(-50vh - 50%), 0) rotate(20deg)" },
          to: { transform: "translate3d(0, calc(-100vh - 100%), 0) rotate(-25deg)" },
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
        "stage-rise": "stage-rise 30s linear infinite",
        shine: "shine 2.6s ease-in-out infinite",
        "mark-in": "mark-in 0.5s ease-in-out forwards",
        "mark-out": "mark-out 0.5s ease-in-out forwards",
        "mark-opacity": "mark-opacity 0.5s ease-in-out forwards",
        "fade-in": "fade-in 0.3s ease-in-out",
      },
      colors: {
        // Marca Kinemo (ver kinemo.co).
        ink: {
          950: "#0B0E16", // encabezado, campos
          900: "#12151F", // fondo de página
          800: "#1C1F2A", // tarjetas y diálogos
          700: "#272A38", // superficies sobre tarjetas
          600: "#2E3240", // bordes
          500: "#4A4F61", // bordes de controles
        },
        brand: {
          DEFAULT: "#F49A32",
          light: "#FBC27D",
          dark: "#B4640B",
        },
        cream: "#F0EDE5",
        mist: "#A3A8B7", // texto secundario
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
