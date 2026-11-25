import { LoaderCircle } from "lucide-react";

import { useHealth } from "../../features/health/useHealth";

export function HealthIndicator() {
  const { data, isError, isPending, error } = useHealth();

  let label = "Checking API";
  let classes: string;
  let dotClasses: string;

  if (isPending) {
    classes = "border-border-strong bg-surface-raised text-text-muted";
    dotClasses = "bg-text-muted";
  } else if (isError) {
    label = "API offline";
    classes = "border-border-strong bg-danger-soft text-danger";
    dotClasses = "bg-danger";
  } else if (data?.status === "ok") {
    label = "API online";
    classes = "border-border-strong bg-success-soft text-success";
    dotClasses = "bg-success";
  } else {
    label = "API degraded";
    classes = "border-border-strong bg-warning-soft text-warning";
    dotClasses = "bg-warning";
  }

  const detail = isError
    ? error instanceof Error
      ? error.message
      : "Unable to reach the backend health endpoint."
    : data
      ? `Local source: ${data.status}; environment: ${data.environment}`
      : "Waiting for the backend health response.";

  return (
    <div
      role="status"
      aria-live="polite"
      title={detail}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${classes}`}
    >
      {isPending ? (
        <LoaderCircle size={12} className="animate-spin" aria-hidden="true" />
      ) : (
        <span className={`size-1.5 rounded-full ${dotClasses}`} aria-hidden="true" />
      )}
      <span>{label}</span>
    </div>
  );
}
