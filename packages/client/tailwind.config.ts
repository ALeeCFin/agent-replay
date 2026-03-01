import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        "bg-primary": "var(--bg-primary)",
        "bg-secondary": "var(--bg-secondary)",
        "bg-surface": "var(--bg-surface)",
        "bg-elevated": "var(--bg-elevated)",
        "text-primary": "var(--text-primary)",
        "text-secondary": "var(--text-secondary)",
        "text-muted": "var(--text-muted)",
        "accent-primary": "var(--accent-primary)",
        "accent-secondary": "var(--accent-secondary)",
        "border-default": "var(--border-default)",
        "border-subtle": "var(--border-subtle)",
        "color-user": "var(--color-user)",
        "color-assistant": "var(--color-assistant)",
        "color-thinking": "var(--color-thinking)",
        "color-tool": "var(--color-tool)",
        "color-tool-result": "var(--color-tool-result)",
        "color-error": "var(--color-error)",
        "color-success": "var(--color-success)",
        "color-warning": "var(--color-warning)",
        "color-code-bg": "var(--color-code-bg)",
        "color-selection": "var(--color-selection)",
      },
      fontFamily: {
        display: "var(--font-display)",
        body: "var(--font-body)",
        mono: "var(--font-mono)",
      },
      spacing: {
        1: "var(--space-1)",
        2: "var(--space-2)",
        3: "var(--space-3)",
        4: "var(--space-4)",
        5: "var(--space-5)",
        6: "var(--space-6)",
        8: "var(--space-8)",
        10: "var(--space-10)",
        12: "var(--space-12)",
      },
      borderRadius: {
        card: "var(--card-border-radius)",
        modal: "var(--modal-border-radius)",
      },
      boxShadow: {
        1: "var(--shadow-1)",
        2: "var(--shadow-2)",
        3: "var(--shadow-3)",
      },
      transitionDuration: {
        fast: "var(--duration-fast)",
        medium: "var(--duration-medium)",
        slow: "var(--duration-slow)",
      },
    },
  },
  plugins: [],
};

export default config;
