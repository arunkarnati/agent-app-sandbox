import { useEffect, useMemo, useRef } from "react";
import { useA2UI } from "@copilotkit/a2ui-renderer";
import { filterA2UIActivityOperations } from "@/lib/a2ui/a2uiActivityFilter";
import type { A2UIProtocolVersion } from "@/lib/a2ui/a2uiProtocol";
import {
  getA2UIActivityUpdates,
  getLatestA2UISurfaceOperations,
  getLatestA2UISurfaceSource,
} from "@/lib/a2ui/a2uiMessages";
import type { A2UIActivityUpdate, A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import type { Message } from "@ag-ui/client";

type SurfaceBootstrap = {
  protocolVersion: A2UIProtocolVersion;
  catalogId: string;
};
type GeneratedSurfaceUpdateOptions = {
  surfaceId: string;
  catalogIdOverride?: string;
  surfaceBootstrap?: SurfaceBootstrap;
};
type ProcessedActivityOperations = Map<
  string,
  { operations: A2UIOperation[]; scaffolded: boolean }
>;
type VersionedActivityUpdate = A2UIActivityUpdate & {
  protocolVersion: A2UIProtocolVersion;
};

function isOperationPrefix(
  prefix: A2UIOperation[],
  operations: A2UIOperation[],
): boolean {
  return (
    prefix.length <= operations.length &&
    prefix.every(
      (operation, index) =>
        JSON.stringify(operation) === JSON.stringify(operations[index]),
    )
  );
}

function didActivityHistoryChange(
  updates: A2UIActivityUpdate[],
  processedOperations: ProcessedActivityOperations,
): boolean {
  const currentMessageIds = new Set(updates.map(({ messageId }) => messageId));
  const historyWasReplaced = [...processedOperations.keys()].some(
    (messageId) => !currentMessageIds.has(messageId),
  );
  const snapshotWasRewritten = updates.some(({ messageId, operations }) => {
    const previous = processedOperations.get(messageId)?.operations;
    return previous !== undefined && !isOperationPrefix(previous, operations);
  });

  return historyWasReplaced || snapshotWasRewritten;
}

function applyNewActivityOperations(
  update: VersionedActivityUpdate,
  processedOperations: ProcessedActivityOperations,
  surfaceId: string,
  surfaceBootstrap: SurfaceBootstrap | undefined,
  clearSurfaces: () => void,
  processMessages: (messages: A2UIOperation[]) => void,
): void {
  const previousState = processedOperations.get(update.messageId);
  const previous = previousState?.operations ?? [];
  const newOperations = update.operations.slice(previous.length);
  const hasInitializedSurface = [...processedOperations.values()].some(
    ({ operations, scaffolded }) =>
      scaffolded || operations.some((operation) => "createSurface" in operation),
  );
  const createsSurface = newOperations.some(
    (operation) => "createSurface" in operation,
  );
  const needsSurfaceBootstrap =
    newOperations.length > 0 &&
    surfaceBootstrap?.protocolVersion === update.protocolVersion &&
    update.operations.some(
      (operation) => "updateComponents" in operation || "updateDataModel" in operation,
    ) &&
    !hasInitializedSurface &&
    !previousState?.scaffolded &&
    !createsSurface;

  if (newOperations.length > 0) {
    // This probe reuses one surface ID, so clear its old renderer state before
    // the A2UI client receives a new createSurface operation.
    if (createsSurface) {
      clearSurfaces();
    }

    if (needsSurfaceBootstrap && surfaceBootstrap) {
      processMessages([
        {
          version: surfaceBootstrap.protocolVersion,
          createSurface: {
            surfaceId,
            catalogId: surfaceBootstrap.catalogId,
          },
        },
        ...newOperations,
      ]);
    } else {
      processMessages(newOperations);
    }
  }

  processedOperations.set(update.messageId, {
    operations: update.operations,
    scaffolded:
      previousState?.scaffolded === true || (needsSurfaceBootstrap && !createsSurface),
  });
}

function synchronizeActivitySnapshots(
  updates: VersionedActivityUpdate[],
  processedOperations: ProcessedActivityOperations,
  activeProtocol: { current: A2UIProtocolVersion | undefined },
  surfaceId: string,
  surfaceBootstrap: SurfaceBootstrap | undefined,
  clearSurfaces: () => void,
  processMessages: (messages: A2UIOperation[]) => void,
): void {
  const nextProtocol = updates.at(-1)?.protocolVersion;
  if (nextProtocol !== activeProtocol.current) {
    clearSurfaces();
    processedOperations.clear();
    activeProtocol.current = nextProtocol;
  }

  if (didActivityHistoryChange(updates, processedOperations)) {
    clearSurfaces();
    processedOperations.clear();
  }

  for (const update of updates) {
    if (update.protocolVersion !== activeProtocol.current) {
      continue;
    }

    applyNewActivityOperations(
      update,
      processedOperations,
      surfaceId,
      surfaceBootstrap,
      clearSurfaces,
      processMessages,
    );
  }
}

/** Apply agent messages to this call's A2UIProvider.
 * Each view owns separate renderer state.
 */
export function useGeneratedSurfaceUpdates(
  messages: Message[],
  options: GeneratedSurfaceUpdateOptions,
): void {
  const { catalogIdOverride, surfaceId, surfaceBootstrap } = options;
  const { processMessages, clearSurfaces } = useA2UI();
  const activityUpdates = useMemo(() => getA2UIActivityUpdates(messages), [messages]);
  const latestSurfaceOperations = useMemo(
    () => getLatestA2UISurfaceOperations(messages),
    [messages],
  );
  const latestSurfaceSource = useMemo(
    () => getLatestA2UISurfaceSource(messages),
    [messages],
  );
  // Snapshots accumulate per message ID; track prior operations to apply only new ones.
  const processedActivityOperations = useRef<ProcessedActivityOperations>(new Map());
  const activeProtocol = useRef<A2UIProtocolVersion | undefined>(undefined);

  useEffect(() => {
    if (latestSurfaceSource === "activity") {
      const latestActivityUpdate = activityUpdates.at(-1);
      const latestActivityBatch = latestActivityUpdate
        ? filterA2UIActivityOperations(latestActivityUpdate.operations, {
            catalogIdOverride,
            surfaceId,
          })
        : undefined;
      if (!latestActivityBatch) {
        processedActivityOperations.current.clear();
        activeProtocol.current = undefined;
        clearSurfaces();
        return;
      }

      let protocolVersion: A2UIProtocolVersion | undefined;
      let protocolUpdates: VersionedActivityUpdate[] = [];

      for (const update of activityUpdates) {
        const batch = filterA2UIActivityOperations(update.operations, {
          catalogIdOverride,
          surfaceId,
        });
        if (!batch) {
          protocolVersion = undefined;
          protocolUpdates = [];
          continue;
        }

        if (protocolVersion !== batch.protocol.version) {
          protocolVersion = batch.protocol.version;
          protocolUpdates = [];
        }

        protocolUpdates.push({
          messageId: update.messageId,
          protocolVersion,
          operations: batch.operations,
        });
      }

      synchronizeActivitySnapshots(
        protocolUpdates,
        processedActivityOperations.current,
        activeProtocol,
        surfaceId,
        surfaceBootstrap,
        clearSurfaces,
        processMessages,
      );
      return;
    }

    processedActivityOperations.current.clear();
    clearSurfaces();
    if (latestSurfaceSource === "tool" && latestSurfaceOperations) {
      const batch = filterA2UIActivityOperations(latestSurfaceOperations, {
        catalogIdOverride,
        surfaceId,
      });
      if (batch) {
        activeProtocol.current = batch.protocol.version;
        processMessages(batch.operations);
      } else {
        activeProtocol.current = undefined;
      }
      return;
    }

    activeProtocol.current = undefined;
  }, [
    activityUpdates,
    clearSurfaces,
    catalogIdOverride,
    latestSurfaceOperations,
    latestSurfaceSource,
    processMessages,
    surfaceId,
    surfaceBootstrap,
  ]);
}
