export const appConfig = {
  title: import.meta.env.VITE_APP_TITLE || "Digital Tailor · Code Atlas",
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || "/api",
  healthUrl: import.meta.env.VITE_HEALTH_URL || "/healthz",
} as const;
