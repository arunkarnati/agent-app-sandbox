import { validateSnapshotOperations } from "@/lib/a2ui/snapshotOperationValidation";
import { parseA2UISnapshotFixture } from "@/lib/a2ui/snapshotFixtures";
import {
  getJsonErrorOffset,
  getOperationOffsets,
} from "@/lib/a2ui/snapshotSourceOffsets";

export {
  getJsonStringFieldOffset,
  getOperationOffsets,
} from "@/lib/a2ui/snapshotSourceOffsets";

export type SnapshotSourceError = {
  error: string;
  offset?: number;
  operationNumber?: number;
};

export type ValidSnapshotSource = {
  operations: ReturnType<typeof parseA2UISnapshotFixture>["operations"];
  surfaceId: string;
};

export function parseSnapshotSource(
  source: string,
  fileName: string,
): ValidSnapshotSource | SnapshotSourceError {
  let operations: unknown;
  try {
    operations = JSON.parse(source);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Invalid A2UI snapshot.",
      offset: getJsonErrorOffset(error, source),
    };
  }

  if (Array.isArray(operations)) {
    const offsets = getOperationOffsets(source);
    const validationError = validateSnapshotOperations(operations);
    if (validationError) {
      return operationError(
        validationError.operationNumber - 1,
        validationError.message,
        offsets,
      );
    }
  }

  try {
    const fixture = parseA2UISnapshotFixture({ operations }, fileName);
    return { operations: fixture.operations, surfaceId: fixture.surfaceId };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Invalid A2UI snapshot.",
    };
  }
}

function operationError(
  index: number,
  message: string,
  offsets: number[],
): SnapshotSourceError {
  return {
    error: `Operation ${index + 1}: ${message}`,
    offset: offsets[index] ?? 0,
    operationNumber: index + 1,
  };
}
