import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        deep: "#0a0908",
        panel: "#15110e",
        lift: "#1d1813",
        gold: "#c9a227",
        "gold-soft": "#e6c86a",
        ink: "#f3ebe0",
        mute: "#a89a88",
        line: "rgba(201, 162, 39, 0.28)",
        out: "#c43c3c",
        inn: "#2f9e6b",
      },
      fontFamily: {
        display: ["var(--font-display)", "Cinzel", "serif"],
        body: ["var(--font-body)", "Spectral", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};

export default config;
