import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Brand palette — peanut butter / mantikilya tones.
        peanut: {
          50: "#fdf8f3",
          100: "#f9ecdd",
          200: "#f0d4ab",
          300: "#e6b876",
          400: "#dc9a4a",
          500: "#cf7f2e",
          600: "#b96523",
          700: "#9a4d1f",
          800: "#7d3f20",
          900: "#67351e",
        },
      },
    },
  },
  plugins: [],
};

export default config;
