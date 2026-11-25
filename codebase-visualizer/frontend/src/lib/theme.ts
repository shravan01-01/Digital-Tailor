const THEME_STORAGE_KEY = "cv-theme";

export type Theme = "dark" | "light";

export function getInitialTheme(): Theme {
  if (typeof document === "undefined") return "dark";

  const current = document.documentElement.dataset.theme;
  if (current === "dark" || current === "light") return current;

  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") return stored;
  } catch {
    // Storage can be unavailable in hardened browser contexts.
  }

  if (typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }

  return "dark";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The visual theme still applies if persistence is unavailable.
  }
}
