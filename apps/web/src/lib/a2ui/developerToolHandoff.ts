import { z } from "zod";
import {
  readBrowserStorageItem,
  removeBrowserStorageItem,
  writeBrowserStorageItem,
} from "@/lib/browser/storage";

const HANDOFF_MAX_AGE_MS = 10 * 60 * 1000;
export const OPEN_A2UI_DEVELOPER_TOOLS_EVENT = "agent-stack-sandbox:open-a2ui-tools";
const handoffSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("a2ui-snapshot"),
    createdAt: z.number(),
    activityId: z.string().min(1),
    surfaceId: z.string().min(1),
    catalogId: z.string().min(1),
    operations: z.array(z.record(z.string(), z.unknown())).min(1),
  }),
  z.object({
    kind: z.literal("tool-payload"),
    createdAt: z.number(),
    toolCallId: z.string().min(1),
    toolName: z.string().min(1),
    parameters: z.unknown(),
    result: z.unknown().optional(),
  }),
]);

export type A2UIDeveloperToolHandoff = z.infer<typeof handoffSchema>;
export type A2UIDeveloperToolHandoffInput =
  | Omit<Extract<A2UIDeveloperToolHandoff, { kind: "a2ui-snapshot" }>, "createdAt">
  | Omit<Extract<A2UIDeveloperToolHandoff, { kind: "tool-payload" }>, "createdAt">;
export type OpenA2UIDeveloperToolsEvent = CustomEvent<{ handled: boolean }>;

export function writeDeveloperToolHandoff(
  handoff: A2UIDeveloperToolHandoffInput,
): boolean {
  return writeBrowserStorageItem(
    "a2uiDeveloperToolHandoff",
    JSON.stringify({ ...handoff, createdAt: Date.now() }),
  );
}

export function clearA2UIDeveloperToolHandoff() {
  removeBrowserStorageItem("a2uiDeveloperToolHandoff");
}

export function consumeA2UIDeveloperToolHandoff():
  | A2UIDeveloperToolHandoff
  | undefined {
  const storedValue = readBrowserStorageItem("a2uiDeveloperToolHandoff");
  removeBrowserStorageItem("a2uiDeveloperToolHandoff");
  if (!storedValue) return undefined;

  try {
    const handoff = handoffSchema.parse(JSON.parse(storedValue));
    if (Date.now() - handoff.createdAt > HANDOFF_MAX_AGE_MS) return undefined;
    return handoff;
  } catch {
    return undefined;
  }
}
