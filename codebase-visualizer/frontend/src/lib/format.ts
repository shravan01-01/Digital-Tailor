const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const countFormatter = new Intl.NumberFormat();

const BYTE_UNITS = ["B", "KB", "MB", "GB"] as const;

export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return dateTimeFormatter.format(date);
}

export function formatBytes(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  if (value < 1_024) {
    return `${countFormatter.format(value)} B`;
  }

  let size = value;
  let unitIndex = 0;
  while (size >= 1_024 && unitIndex < BYTE_UNITS.length - 1) {
    size /= 1_024;
    unitIndex += 1;
  }
  return `${size.toFixed(size >= 10 ? 0 : 1)} ${BYTE_UNITS[unitIndex]}`;
}

export function formatCount(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  return countFormatter.format(value);
}
