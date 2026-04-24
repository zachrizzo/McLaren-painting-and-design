import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx,js,jsx}",
    "./components/**/*.{ts,tsx,js,jsx}",
    "./lib/**/*.{ts,tsx,js,jsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      screens: { "2xl": "1280px" },
    },
    extend: {
      colors: {
        // Design tokens extracted from DesignApp.jsx inline styles
        navy: {
          DEFAULT: "#0A2540",
          50: "#F0F3F7",
          100: "#D6DEE8",
          200: "#ADBDD1",
          300: "#839CBA",
          400: "#5A7BA3",
          500: "#3A5B8C",
          600: "#284670",
          700: "#1A3458",
          800: "#102A44",
          900: "#0A2540",
          950: "#051327",
        },
        paper: "#FAF9F4",
        warm: "#ECE7D8",
        accent: {
          orange: "#F02E19",
          burnt: "#E67E22",
          teal: "#00B8A9",
          ochre: "#C9A227",
        },
      },
      fontFamily: {
        display: ["var(--font-fraunces)", "Fraunces", "serif"],
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
      },
      fontSize: {
        "display-xl": ["clamp(52px, 7vw, 108px)", { lineHeight: "0.98", letterSpacing: "-0.03em" }],
        "display-lg": ["clamp(36px, 4.5vw, 56px)", { lineHeight: "1.05", letterSpacing: "-0.025em" }],
        "display-md": ["clamp(32px, 3.6vw, 48px)", { lineHeight: "1.05", letterSpacing: "-0.02em" }],
      },
      borderRadius: {
        xl2: "14px",
        "2xl": "16px",
        "3xl": "20px",
      },
      boxShadow: {
        "soft": "0 1px 0 rgba(255,255,255,.5) inset, 0 12px 40px rgba(0,0,0,.18)",
        "inset-soft": "inset 0 0 0 1px rgba(10,37,64,.04)",
      },
      keyframes: {
        rise: { from: { opacity: "0", transform: "translateY(14px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        fadeIn: { from: { opacity: "0" }, to: { opacity: "1" } },
        wordRise: { from: { opacity: "0", transform: "translateY(24px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        shimmer: { "0%": { backgroundPosition: "-200% 0" }, "100%": { backgroundPosition: "200% 0" } },
        marquee: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        sparkle: {
          "0%": { transform: "scale(.2) rotate(0deg)", opacity: "0" },
          "30%": { transform: "scale(1) rotate(90deg)", opacity: "1" },
          "100%": { transform: "scale(.4) rotate(270deg)", opacity: "0" },
        },
      },
      animation: {
        rise: "rise .8s cubic-bezier(.2,.6,.2,1) both",
        fadeIn: "fadeIn .8s ease both",
        wordRise: "wordRise .9s cubic-bezier(.2,.7,.2,1) both",
        shimmer: "shimmer 2.5s linear infinite",
        marquee: "marquee 40s linear infinite",
        sparkle: "sparkle 1.2s ease-out",
      },
      transitionTimingFunction: {
        "out-expo": "cubic-bezier(0.16, 1, 0.3, 1)",
        "out-sine": "cubic-bezier(0.39, 0.575, 0.565, 1)",
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
};

export default config;
