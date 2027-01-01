import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

// One ramp per brand hue. Tailwind's default names are mapped onto these so
// every shade in the app comes from the Harvest Generation palette.
const neutral = {
  50: "#FAF6F1",
  100: "#F1EAE2",
  200: "#E9E1D8",
  300: "#D6CABD",
  400: "#7D7167",
  500: "#6A6058",
  600: "#554C45",
  700: "#443C36",
  800: "#352F2A",
  900: "#2B2622",
  950: "#1D1916",
};
// Approved.
const olive = {
  50: "#F3F6EA",
  100: "#EBEFDD",
  200: "#D9E0C2",
  300: "#BCC797",
  400: "#93A264",
  500: "#6F7F3F",
  600: "#5B6C32",
  700: "#4C5B27",
  800: "#3F4C21",
  900: "#333D1B",
  950: "#22290F",
};
// Submitted.
const blue = {
  50: "#EFF4F9",
  100: "#E3ECF4",
  200: "#CBDBE9",
  300: "#A3BFD9",
  400: "#6E96BA",
  500: "#49749B",
  600: "#3A618A",
  700: "#2F5273",
  800: "#27445F",
  900: "#20384E",
  950: "#14242F",
};
// Main action, and anything that needs the person.
const terracotta = {
  50: "#FDF4F0",
  100: "#FAEAE4",
  200: "#F3D3C7",
  300: "#E8AE9A",
  400: "#DC7F61",
  500: "#C24E2E",
  600: "#AE3F27",
  700: "#8F3220",
  800: "#742A1C",
  900: "#5C2218",
  950: "#35120B",
};
// Errors and deleting only.
const red = {
  50: "#FCF1F1",
  100: "#F8E1E2",
  200: "#EFC5C7",
  300: "#E09A9E",
  400: "#CB636A",
  500: "#B93E48",
  600: "#A8202D",
  700: "#8B1923",
  800: "#70161E",
  900: "#5A141A",
  950: "#34090D",
};

// Warnings and waiting.
const ochre = {
  50: "#FCF6E9",
  100: "#F8ECD2",
  200: "#EDDAB0",
  300: "#DFC080",
  400: "#C99A45",
  500: "#AE7B24",
  600: "#8F6318",
  700: "#754F13",
  800: "#5D3F12",
  900: "#493210",
  950: "#2A1C08",
};

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    fontFamily: {
      sans: ["var(--font-inter)", "Arial", "sans-serif"],
      heading: ["var(--font-heading)", "Arial", "sans-serif"],
    },
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontSize: {
        // Phones run slightly smaller; see --text-* in globals.css.
        xs: ["var(--text-xs)", { lineHeight: "1.45" }],
        sm: ["var(--text-sm)", { lineHeight: "1.5" }],
      },
      colors: {
        zinc: neutral,
        slate: neutral,
        gray: neutral,
        emerald: olive,
        green: olive,
        sky: blue,
        blue,
        indigo: blue,
        violet: blue,
        purple: blue,
        rose: terracotta,
        amber: ochre,
        orange: terracotta,
        yellow: ochre,
        red,
        border: "rgb(var(--border) / <alpha-value>)",
        input: "rgb(var(--input) / <alpha-value>)",
        ring: "rgb(var(--ring) / <alpha-value>)",
        background: "rgb(var(--background) / <alpha-value>)",
        foreground: "rgb(var(--foreground) / <alpha-value>)",
        primary: {
          DEFAULT: "rgb(var(--primary) / <alpha-value>)",
          hover: "rgb(var(--primary-hover) / <alpha-value>)",
          foreground: "rgb(var(--primary-foreground) / <alpha-value>)",
        },
        secondary: {
          DEFAULT: "rgb(var(--secondary) / <alpha-value>)",
          foreground: "rgb(var(--secondary-foreground) / <alpha-value>)",
        },
        destructive: {
          DEFAULT: "rgb(var(--destructive) / <alpha-value>)",
          foreground: "rgb(var(--destructive-foreground) / <alpha-value>)",
        },
        muted: {
          DEFAULT: "rgb(var(--muted) / <alpha-value>)",
          foreground: "rgb(var(--muted-foreground) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "rgb(var(--accent) / <alpha-value>)",
          foreground: "rgb(var(--accent-foreground) / <alpha-value>)",
        },
        popover: {
          DEFAULT: "rgb(var(--popover) / <alpha-value>)",
          foreground: "rgb(var(--popover-foreground) / <alpha-value>)",
        },
        card: {
          DEFAULT: "rgb(var(--card) / <alpha-value>)",
          foreground: "rgb(var(--card-foreground) / <alpha-value>)",
        },
      },
      borderRadius: {
        sm: "0.5rem",
        md: "0.625rem",
        lg: "0.75rem",
        xl: "1rem",
        "2xl": "1.25rem",
        "3xl": "1.5rem",
      },
      boxShadow: {
        // Warm brown, never black, so shadows belong to the surface beneath.
        sm: "0 1px 2px rgb(92 58 32 / 0.08)",
        DEFAULT: "0 1px 3px rgb(92 58 32 / 0.12)",
        md: "0 1px 2px rgb(92 58 32 / 0.08), 0 4px 12px rgb(92 58 32 / 0.08)",
        lg: "0 1px 2px rgb(92 58 32 / 0.1), 0 10px 30px rgb(92 58 32 / 0.14)",
        xl: "0 2px 4px rgb(92 58 32 / 0.1), 0 20px 48px rgb(92 58 32 / 0.18)",
        "2xl": "0 2px 4px rgb(92 58 32 / 0.1), 0 24px 64px rgb(92 58 32 / 0.22)",
      },
      transitionTimingFunction: {
        // Critically damped: settles without overshoot.
        settle: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [animate],
};
export default config;
