export function formatDuration(nanos: string): string {
  const milliseconds = Number(nanos) / 1_000_000;
  if (milliseconds < 1) return `${Number(nanos) / 1_000_000} ms`;
  if (milliseconds < 1000) return `${milliseconds} ms`;
  return `${(milliseconds / 1000).toFixed(2)} s`;
}

export function formatTimestamp(timestamp: string): string {
  if (!timestamp) return "Time unavailable";
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "Time unavailable" : date.toLocaleString();
}
