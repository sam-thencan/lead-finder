import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          50: "#f7f7f8",
          100: "#eeeef0",
          200: "#d8d9dd",
          300: "#b6b8c0",
          400: "#888a96",
          500: "#5e6170",
          600: "#3f424f",
          700: "#2a2c36",
          800: "#1a1c24",
          900: "#0f1015",
        },
        accent: {
          DEFAULT: "#4f46e5",
          soft: "#eef2ff",
        },
      },
    },
  },
  plugins: [],
};

export default config;
