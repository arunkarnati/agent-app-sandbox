import { JsonPreview } from "@/components/shared/JsonPreview";
import { ExportA2UIRunButton } from "../ExportA2UIRunButton";
import type { InspectorPanelProps } from "../types";
import type { Message } from "@ag-ui/client";
import {
  getA2UIActivityUpdates,
  getLatestA2UIActivityMessage,
  getLatestA2UISurfaceOperations,
  getLatestA2UISurfaceSource,
} from "@/lib/a2ui/a2uiMessages";
import { getA2UIProtocolForOperations } from "@/lib/a2ui/a2uiProtocol";

function getLatestTurnActivityUpdates(messages: Message[]) {
  const latestActivity = getLatestA2UIActivityMessage(messages);
  if (!latestActivity) return [];

  const latestActivityIndex = messages.indexOf(latestActivity);
  let turnStartIndex = 0;
  for (let index = latestActivityIndex - 1; index >= 0; index -= 1) {
    if (messages[index].role === "user") {
      turnStartIndex = index + 1;
      break;
    }
  }

  return getA2UIActivityUpdates(
    messages.slice(turnStartIndex, latestActivityIndex + 1),
  );
}

export function A2UIPayloadPanel({ messages }: InspectorPanelProps) {
  const source = getLatestA2UISurfaceSource(messages);
  const activitySnapshots = getLatestTurnActivityUpdates(messages);
  const directOperations = getLatestA2UISurfaceOperations(messages);
  let payload: unknown;
  if (source === "activity") {
    payload = activitySnapshots.map((snapshot, index) => ({
      snapshot: index + 1,
      activity_id: snapshot.messageId,
      protocol_version:
        getA2UIProtocolForOperations(snapshot.operations)?.version ??
        "mixed or unsupported",
      operations: snapshot.operations,
    }));
  } else if (directOperations) {
    payload = {
      protocol_version:
        getA2UIProtocolForOperations(directOperations)?.version ??
        "mixed or unsupported",
      operations: directOperations,
    };
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <ExportA2UIRunButton messages={messages} />
      </div>
      <p className="text-xs text-slate-500">
        Each surface update must use one protocol version and its matching catalog. A
        protocol change resets the rendered surface; versions are not converted between
        wire formats. Snapshots with the same activity ID are stages of one update.
      </p>
      <JsonPreview
        value={
          payload ?? "No A2UI output yet. Run a prompt from this probe's Smoke checks."
        }
      />
    </div>
  );
}
