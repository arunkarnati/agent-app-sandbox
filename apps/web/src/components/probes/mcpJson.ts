export function formatMcpJson(value: unknown): string {
  return JSON.stringify(value, null, 2) ?? "No output returned.";
}
