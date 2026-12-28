import { open } from "node:fs/promises";

export const PROCESS_LOG_LINE_LIMIT = 80;

export function sanitizeServiceOutput(output: string): string[] {
  return output
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) =>
      line
        .replace(
          /\b(GOOGLE_API_KEY|GEMINI_API_KEY|API_KEY|ACCESS_TOKEN|AUTH_TOKEN|MCP_INSPECTOR_API_TOKEN|MCP_PROXY_AUTH_TOKEN)\s*[:=]\s*([^\s,;]+)/gi,
          "$1=[redacted]",
        )
        .replace(
          /([?&](?:MCP_INSPECTOR_API_TOKEN|MCP_PROXY_AUTH_TOKEN|autoConnect)=)[^&\s]+/gi,
          "$1[redacted]",
        )
        .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, "[redacted]")
        .slice(0, 1000),
    );
}

export async function readServiceOutput(path: string): Promise<string[]> {
  let file;
  try {
    file = await open(path, "r");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  try {
    const { size } = await file.stat();
    const offset = Math.max(0, size - 80_000);
    const buffer = Buffer.alloc(size - offset);
    const { bytesRead } = await file.read(buffer, 0, buffer.length, offset);
    let output = buffer.toString("utf8", 0, bytesRead);
    // A truncated first line may have lost the label needed to redact its value.
    if (offset > 0) {
      const newline = output.indexOf("\n");
      if (newline < 0) return [];
      output = output.slice(newline + 1);
    }
    return sanitizeServiceOutput(output).slice(-PROCESS_LOG_LINE_LIMIT);
  } finally {
    await file.close();
  }
}
