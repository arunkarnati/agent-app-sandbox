import type { Message } from "@ag-ui/client";
import { getA2UIActivityUpdates } from "@/lib/a2ui/a2uiMessages";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";

export type SurfaceActivityHistoryEntry = {
  id: number;
  agentId: string;
  threadId: string;
  surfaceId: string;
  activityId: string;
  revision: number;
  capturedAt: number;
  operations: A2UIOperation[];
};

type RecordSurfaceActivitiesInput = {
  agentId: string;
  threadId: string;
  messages: Message[];
};

const EMPTY_HISTORY: SurfaceActivityHistoryEntry[] = [];
let history: SurfaceActivityHistoryEntry[] = EMPTY_HISTORY;
let nextEntryId = 1;
const latestSnapshotByActivity = new Map<string, string>();
const revisionByActivity = new Map<string, number>();
const listeners = new Set<() => void>();

function getSurfaceId(operation: A2UIOperation): string | undefined {
  for (const key of ["createSurface", "updateComponents", "updateDataModel"]) {
    const payload = operation[key];
    if (
      typeof payload === "object" &&
      payload !== null &&
      "surfaceId" in payload &&
      typeof payload.surfaceId === "string" &&
      payload.surfaceId.length > 0
    ) {
      return payload.surfaceId;
    }
  }

  return undefined;
}

function notifyListeners() {
  for (const listener of listeners) listener();
}

export function subscribeToSurfaceActivityHistory(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSurfaceActivityHistorySnapshot() {
  return history;
}

export function recordSurfaceActivities({
  agentId,
  threadId,
  messages,
}: RecordSurfaceActivitiesInput) {
  const newEntries: SurfaceActivityHistoryEntry[] = [];

  for (const activity of getA2UIActivityUpdates(messages)) {
    const operationsBySurface = new Map<string, A2UIOperation[]>();
    for (const operation of activity.operations) {
      const surfaceId = getSurfaceId(operation);
      if (!surfaceId) continue;
      const operations = operationsBySurface.get(surfaceId) ?? [];
      operations.push(operation);
      operationsBySurface.set(surfaceId, operations);
    }

    for (const [surfaceId, operations] of operationsBySurface) {
      const activityKey = `${agentId}\u0000${threadId}\u0000${activity.messageId}\u0000${surfaceId}`;
      const snapshot = JSON.stringify(operations);
      if (latestSnapshotByActivity.get(activityKey) === snapshot) continue;

      latestSnapshotByActivity.set(activityKey, snapshot);
      const revision = (revisionByActivity.get(activityKey) ?? 0) + 1;
      revisionByActivity.set(activityKey, revision);
      newEntries.push({
        id: nextEntryId,
        agentId,
        threadId,
        surfaceId,
        activityId: activity.messageId,
        revision,
        capturedAt: Date.now(),
        operations: JSON.parse(snapshot) as A2UIOperation[],
      });
      nextEntryId += 1;
    }
  }

  if (newEntries.length === 0) return;
  history = [...history, ...newEntries];
  notifyListeners();
}

export function clearSurfaceActivityHistory() {
  if (history.length === 0) return;
  history = EMPTY_HISTORY;
  notifyListeners();
}
