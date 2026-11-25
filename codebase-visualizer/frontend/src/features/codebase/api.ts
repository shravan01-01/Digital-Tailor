import { appConfig } from "../../lib/config";
import type { LocalGraphResponse, SourceFileResponse } from "./types";

type ApiErrorBody = {
  detail?: string | { code?: string; message?: string };
};

async function requestJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${appConfig.apiBaseUrl}${path}`, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    let message = `Request failed with status ${response.status}.`;
    try {
      const body = (await response.json()) as ApiErrorBody;
      if (typeof body.detail === "string") {
        message = body.detail;
      } else if (body.detail?.message) {
        message = body.detail.message;
      }
    } catch {
      // Keep the HTTP status message when the response is not JSON.
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export function fetchLocalGraph(signal?: AbortSignal): Promise<LocalGraphResponse> {
  return requestJson<LocalGraphResponse>("/codebase/graph", signal);
}

export function fetchSourceFile(
  path: string,
  signal?: AbortSignal,
): Promise<SourceFileResponse> {
  const params = new URLSearchParams({ path });
  return requestJson<SourceFileResponse>(`/codebase/file?${params.toString()}`, signal);
}
