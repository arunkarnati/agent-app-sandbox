import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import { getA2UISurfaceId } from "@/lib/a2ui/snapshotOperations";

export type A2UISnapshotFixture = {
  id: string;
  fileName: string;
  title: string;
  description: string;
  operations: A2UIOperation[];
  surfaceId: string;
};

export type A2UISnapshotFixtureWarning = {
  fileName: string;
  message: string;
};

export type A2UISnapshotFixtureCatalog = {
  snapshots: A2UISnapshotFixture[];
  warnings: A2UISnapshotFixtureWarning[];
};

export function parseA2UISnapshotFixture(
  value: unknown,
  fileName: string,
): A2UISnapshotFixture {
  if (!isRecord(value)) {
    throw new Error("Fixture must contain a JSON object.");
  }

  const operations = value.operations;
  if (
    !Array.isArray(operations) ||
    operations.length === 0 ||
    operations.some((operation) => !isRecord(operation))
  ) {
    throw new Error("Fixture must contain a non-empty operations array.");
  }

  const typedOperations = operations as A2UIOperation[];
  if (typedOperations.some((operation) => operation.version !== "1.0")) {
    throw new Error("Only A2UI v1.0 snapshots are supported.");
  }

  const surfaceId = getA2UISurfaceId(typedOperations);
  if (!surfaceId) {
    throw new Error("Snapshot operations must create a surface with a surface ID.");
  }
  const referencedSurfaceIds = typedOperations.flatMap((operation) =>
    Object.values(operation).flatMap((payload) =>
      isRecord(payload) && typeof payload.surfaceId === "string"
        ? [payload.surfaceId]
        : [],
    ),
  );
  if (referencedSurfaceIds.some((id) => id !== surfaceId)) {
    throw new Error("A snapshot fixture must update only its created surface.");
  }

  const stem = fileName.replace(/\.json$/i, "");
  const title = readOptionalText(value.title) ?? formatFixtureTitle(stem);
  const description =
    readOptionalText(value.description) ?? "A synthetic A2UI v1.0 snapshot.";

  return {
    id: stem,
    fileName,
    title,
    description,
    operations: typedOperations,
    surfaceId,
  };
}

export function isA2UISnapshotFixtureCatalog(
  value: unknown,
): value is A2UISnapshotFixtureCatalog {
  return (
    isRecord(value) &&
    Array.isArray(value.snapshots) &&
    value.snapshots.every(isSnapshotFixture) &&
    Array.isArray(value.warnings) &&
    value.warnings.every(isSnapshotFixtureWarning)
  );
}

function formatFixtureTitle(value: string): string {
  return value
    .replace(/[-_]+/g, " ")
    .replace(/\bv(\d+)\.(\d+)\b/gi, "v$1.$2")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function readOptionalText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSnapshotFixture(value: unknown): value is A2UISnapshotFixture {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.fileName === "string" &&
    typeof value.title === "string" &&
    typeof value.description === "string" &&
    Array.isArray(value.operations) &&
    typeof value.surfaceId === "string"
  );
}

function isSnapshotFixtureWarning(value: unknown): value is A2UISnapshotFixtureWarning {
  return (
    isRecord(value) &&
    typeof value.fileName === "string" &&
    typeof value.message === "string"
  );
}
