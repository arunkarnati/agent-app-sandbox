import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import { filterA2UIActivityOperations } from "@/lib/a2ui/a2uiActivityFilter";
import { getA2UIProtocolForOperations } from "@/lib/a2ui/a2uiProtocol";

export type RenderableA2UISnapshot = {
  operations: A2UIOperation[];
  surfaceId: string;
};

export function getA2UISurfaceId(operations: A2UIOperation[]): string | undefined {
  const createSurface = operations.find((operation) => {
    const value = operation.createSurface;
    return isRecord(value);
  })?.createSurface;

  if (!isRecord(createSurface)) {
    return undefined;
  }

  return typeof createSurface.surfaceId === "string"
    ? createSurface.surfaceId
    : undefined;
}

export function stringifySnapshot(operations: A2UIOperation[]): string {
  return JSON.stringify(operations, null, 2);
}

export function parseSnapshotJson(value: string): A2UIOperation[] {
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed)) {
    throw new Error("A2UI snapshot must be a JSON array of messages.");
  }

  if (
    parsed.some(
      (operation) =>
        typeof operation !== "object" || operation === null || Array.isArray(operation),
    )
  ) {
    throw new Error("Every A2UI message must be a JSON object.");
  }

  return parsed as A2UIOperation[];
}

export function parseRenderableA2UISnapshot(value: string): RenderableA2UISnapshot {
  const operations = parseSnapshotJson(value);
  const protocol = getA2UIProtocolForOperations(operations);
  if (protocol?.version !== "1.0") {
    throw new Error("Snapshot rendering supports only A2UI v1.0 operations.");
  }

  const surfaceId = getA2UISurfaceId(operations);
  if (!surfaceId) {
    throw new Error("Snapshot operations must create a surface with a surface ID.");
  }

  const batch = filterA2UIActivityOperations(operations, { surfaceId });
  if (!batch || batch.operations.length !== operations.length) {
    throw new Error(
      "Snapshot messages must use one BasicCatalog surface and valid A2UI operations.",
    );
  }

  return { operations: batch.operations, surfaceId };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
