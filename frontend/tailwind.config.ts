import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: "#2563EB",
          navy: "#0F172A",
          bg: "#F8FAFC",
          surface: "#FFFFFF",
          amber: "#F59E0B",
          gold: "#FFC83D",
        },
      },
      fontFamily: {
        heading: ['"Satoshi"', "system-ui", "sans-serif"],
        sans: ['"Satoshi"', "system-ui", "sans-serif"],
      },
      borderRadius: {
        xl: "0.75rem",
      },
    },
  },
  plugins: [],
};

export default config;
