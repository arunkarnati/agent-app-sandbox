"use client";

import { useAgent } from "@copilotkit/react-core/v2";
import { useMemo, useState } from "react";
import type { Message } from "@ag-ui/client";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { ProbeStagePanel } from "@/components/shared/ProbeStagePanel";
import type { ProbeStage } from "@/components/shared/ProbeStagePanel";
import { getA2UIActivityUpdates } from "@/lib/a2ui/a2uiMessages";
import { DIRECT_AG_UI_BACKEND_A2UI_CONFIG } from "@/lib/a2ui/directAgUiBackendConfig";
import { directAgUiBackendCatalog } from "@/lib/a2ui/directAgUiBackendCatalog";

const STAGES = [
  {
    id: "scaffold",
    label: "Scaffold",
    hint: "First A2UI activity in the latest prompt turn",
    owner: "Browser · groups the backend's existing stream",
    description:
      "The first A2UI activity message is shown as the scaffold. The browser reads it from the current chat thread; it does not request extra backend data.",
  },
  {
    id: "fills",
    label: "Fills",
    hint: "Subsequent A2UI activity messages",
    owner: "Browser · preserves stream order",
    description:
      "Each later A2UI activity message from the latest prompt turn is shown in order so you can inspect the streamed updates after the scaffold.",
  },
  {
    id: "review",
    label: "Review",
    hint: "Final assistant response for the latest prompt",
    owner: "Browser · reads the existing chat response",
    description:
      "This shows the assistant's final response and how many A2UI activity messages arrived in the turn. It does not imply a separate reviewer call unless the backend response reports one.",
  },
  {
    id: "surface",
    label: "Current surface",
    hint: "Rendered from the complete probe thread",
    owner: "Browser · direct AG-UI backend catalog",
    description:
      "A separate preview replays the direct backend's A2UI activities with the same surface ID, catalog, and bootstrap configuration as the chat renderer.",
  },
] as const;

type StageId = (typeof STAGES)[number]["id"];
const TYPED_STAGES: readonly ProbeStage<StageId>[] = STAGES;

function getLatestPromptTurn(messages: Message[]) {
  const lastUserMessageIndex = messages.findLastIndex(
    (message) => message.role === "user",
  );
  return lastUserMessageIndex < 0 ? [] : messages.slice(lastUserMessageIndex);
}

function getLastAssistantResponse(messages: Message[]) {
  return [...messages]
    .reverse()
    .find(
      (message) =>
        message.role === "assistant" &&
        message.content !== undefined &&
        message.content !== null &&
        message.content !== "",
    );
}

export function DirectAgUiBackendStages() {
  const { agent } = useAgent();
  const [selectedStage, setSelectedStage] = useState<StageId>("surface");
  const turnMessages = useMemo(
    () => getLatestPromptTurn(agent.messages),
    [agent.messages],
  );
  const activities = useMemo(
    () => getA2UIActivityUpdates(turnMessages),
    [turnMessages],
  );
  const assistantResponse = getLastAssistantResponse(turnMessages);

  return (
    <section aria-label="Direct AG-UI backend stages" className="mt-4">
      <p className="mb-3 text-sm leading-6 text-slate-600">
        These stages are browser views over the current chat stream. They do not change
        the AG-UI backend or add a separate request path.
      </p>
      <ProbeStagePanel
        idPrefix="direct-ag-ui-backend-stages"
        label="Direct AG-UI backend stages"
        stages={TYPED_STAGES}
        selectedStage={selectedStage}
        onStageChange={setSelectedStage}
        renderStage={(stage) => {
          if (stage.id === "scaffold") {
            return activities[0] ? (
              <JsonPreview value={activities[0]} />
            ) : (
              <EmptyStage message="The scaffold appears after the first prompt emits an A2UI activity." />
            );
          }

          if (stage.id === "fills") {
            return activities.length > 1 ? (
              <JsonPreview value={activities.slice(1)} />
            ) : (
              <EmptyStage message="No separate fill activity has arrived after the scaffold yet." />
            );
          }

          if (stage.id === "surface") {
            return agent.messages.length > 0 ? (
              <GeneratedSurfacePreview
                messages={agent.messages}
                surfaceId={DIRECT_AG_UI_BACKEND_A2UI_CONFIG.surfaceId}
                catalogIdOverride={DIRECT_AG_UI_BACKEND_A2UI_CONFIG.catalogId}
                surfaceBootstrap={{
                  protocolVersion: DIRECT_AG_UI_BACKEND_A2UI_CONFIG.protocolVersion,
                  catalogId: DIRECT_AG_UI_BACKEND_A2UI_CONFIG.catalogId,
                }}
                catalog={directAgUiBackendCatalog}
              />
            ) : (
              <EmptyStage message="The current surface appears after the first A2UI activity." />
            );
          }

          return assistantResponse ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                {activities.length} A2UI{" "}
                {activities.length === 1 ? "activity" : "activities"} in this prompt
                turn
              </p>
              <h3 className="text-sm font-semibold text-slate-900">
                Final assistant response
              </h3>
              <JsonPreview value={assistantResponse.content} />
              {activities.at(-1) ? (
                <>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Final A2UI activity
                  </h3>
                  <JsonPreview value={activities.at(-1)} />
                </>
              ) : null}
            </div>
          ) : (
            <EmptyStage message="The final assistant response appears when the run completes." />
          );
        }}
      />
    </section>
  );
}

function EmptyStage({ message }: { message: string }) {
  return (
    <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">
      {message}
    </p>
  );
}
