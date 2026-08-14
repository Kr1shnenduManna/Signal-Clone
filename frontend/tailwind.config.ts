import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./contexts/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        "surface-sidebar": "#121212",
        "surface-chat": "#181818",
        "surface-header": "#1f1f1f",
        "surface-hover": "#1f1f1f",
        "surface-active": "#2a2a2a",
        "surface-input": "#2a2a2a",
        "bubble-incoming": "#2a2a2a",
        "bubble-outgoing": "#2c6bed",
        "border-panel": "#2a2a2a",
        "ink-primary": "#e6e6e6",
        "ink-secondary": "#a3a3a3",
        "ink-muted": "#717171",
        "ink-link": "#5b8cff",
      },
    },
  },
};

export default config;
