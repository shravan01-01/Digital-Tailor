import { Moon, Sun } from "lucide-react";

import { useTheme } from "../../hooks/useTheme";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const nextTheme = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${nextTheme} theme`}
      title={`Switch to ${nextTheme} theme`}
      className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-surface-raised text-text-secondary transition hover:border-border-strong hover:text-text-primary"
    >
      {theme === "dark" ? (
        <Sun size={15} strokeWidth={1.8} aria-hidden="true" />
      ) : (
        <Moon size={15} strokeWidth={1.8} aria-hidden="true" />
      )}
    </button>
  );
}
