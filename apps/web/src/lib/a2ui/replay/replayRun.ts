import type { Message } from "@ag-ui/client";

export const REPLAY_RUN_FORMAT = "agent-stack-a2ui-replay";
export const REPLAY_RUN_FORMAT_VERSION = 1;

export type ReplayRun = {
  format: typeof REPLAY_RUN_FORMAT;
  formatVersion: typeof REPLAY_RUN_FORMAT_VERSION;
  id: string;
  probeId?: string;
  name: string;
  capturedAt: string;
  messages: Message[];
};

export function createReplayRun(
  messages: Message[],
  options: { name: string; probeId?: string },
): ReplayRun {
  return {
    format: REPLAY_RUN_FORMAT,
    formatVersion: REPLAY_RUN_FORMAT_VERSION,
    id: crypto.randomUUID(),
    ...(options.probeId ? { probeId: options.probeId } : {}),
    name: options.name,
    capturedAt: new Date().toISOString(),
    messages: JSON.parse(JSON.stringify(messages)) as Message[],
  };
}

const MESSAGE_ROLES = new Set([
  "assistant",
  "activity",
  "developer",
  "reasoning",
  "system",
  "tool",
  "user",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isReplayMessage(value: unknown): value is Message {
  if (!isRecord(value) || typeof value.id !== "string") return false;
  if (typeof value.role !== "string" || !MESSAGE_ROLES.has(value.role)) return false;

  switch (value.role) {
    case "assistant":
      return (
        (value.content === undefined || typeof value.content === "string") &&
        (value.toolCalls === undefined || Array.isArray(value.toolCalls))
      );
    case "activity":
      return typeof value.activityType === "string" && isRecord(value.content);
    case "developer":
    case "system":
    case "user":
      return typeof value.content === "string" || Array.isArray(value.content);
    case "reasoning":
      return typeof value.content === "string";
    case "tool":
      return (
        typeof value.toolCallId === "string" &&
        (typeof value.content === "string" || Array.isArray(value.content))
      );
  }

  return false;
}

export function parseReplayRun(value: unknown): ReplayRun {
  if (
    !isRecord(value) ||
    value.format !== REPLAY_RUN_FORMAT ||
    value.formatVersion !== REPLAY_RUN_FORMAT_VERSION ||
    typeof value.id !== "string" ||
    (value.probeId !== undefined && typeof value.probeId !== "string") ||
    typeof value.name !== "string" ||
    value.name.trim().length === 0 ||
    typeof value.capturedAt !== "string" ||
    Number.isNaN(Date.parse(value.capturedAt)) ||
    !Array.isArray(value.messages) ||
    value.messages.length === 0 ||
    !value.messages.every(isReplayMessage)
  ) {
    throw new Error("This file is not a supported A2UI replay run.");
  }

  return value as ReplayRun;
}
