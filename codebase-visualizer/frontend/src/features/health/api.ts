import { appConfig } from "../../lib/config";

export type HealthResponse = {
  status: "ok" | "degraded";
  service: string;
  version: string;
  environment: string;
  timestamp: string;
};

export async function fetchHealth(): Promise<HealthResponse> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5_000);

  try {
    const response = await fetch(appConfig.healthUrl, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    const body = (await response.json().catch(() => null)) as HealthResponse | null;

    if (!body) {
      throw new Error(`Health endpoint returned ${response.status} without JSON`);
    }

    if (!response.ok && response.status !== 503) {
      throw new Error(`Health endpoint returned ${response.status}`);
    }

    return body;
  } finally {
    window.clearTimeout(timeout);
  }
}
