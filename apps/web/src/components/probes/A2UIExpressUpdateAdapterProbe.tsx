"use client";

import { useAgent } from "@copilotkit/react-core/v2";
import { useMemo, useState } from "react";
import type { Message } from "@ag-ui/client";
import Link from "next/link";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import { MermaidDiagramButton } from "@/components/diagrams/MermaidDiagramButton";
import { A2UIExpressRunManagerDialog } from "@/components/probes/A2UIExpressRunManagerDialog";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { ProbeStagePanel } from "@/components/shared/ProbeStagePanel";
import type { ProbeStage } from "@/components/shared/ProbeStagePanel";
import { getA2UIActivityOperationBatches } from "@/lib/a2ui/a2uiMessages";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import { createReplayRun } from "@/lib/a2ui/replay/replayRun";
import type { ReplayRun } from "@/lib/a2ui/replay/replayRun";
import { saveReplayRun } from "@/lib/a2ui/replay/replayRunStore";
import {
  CURRENT_REPLAY_SELECTION,
  useReplayRunController,
} from "@/lib/a2ui/replay/useReplayRunController";
import {
  A2UI_UPDATE_ADAPTER_PROBE_CATALOG_ID,
  A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID,
  a2uiUpdateAdapterProbeCatalog,
} from "@/lib/a2ui/updateAdapterProbeCatalog";

type ProbeTrace = {
  probe: "a2ui-express-update-adapter";
  synthetic: boolean;
  catalog_id: string;
  surface_id: string;
  express_source: string;
  compiled_snapshot: unknown[];
  adapted_operations: unknown[];
  update_validation: unknown;
};

const STAGES = [
  {
    id: "express",
    label: "Model-generated Express",
    hint: "The UI source written by the model",
    owner: "Agent API · Pydantic AI agent calls the configured model",
    description:
      "The model writes A2UI Express source. The backend compiler, not the model, turns this source into protocol operations.",
  },
  {
    id: "snapshot",
    label: "Compiled A2UI snapshot",
    hint: "The compiler output, including createSurface",
    owner: "Agent API · Pydantic AI tool runs the Express compiler",
    description:
      "The compiler creates a complete A2UI v1.0 snapshot. This stage includes createSurface.",
  },
  {
    id: "updates",
    label: "Adapted incremental updates",
    hint: "The operations sent to the existing activity path",
    owner: "Agent API · Pydantic AI tool runs this probe’s adapter",
    description:
      "The probe adapter drops createSurface and keeps component/data updates for the existing activity path.",
  },
  {
    id: "validation",
    label: "Sandbox validation",
    hint: "Validation against this probe’s synthetic catalog",
    owner: "Agent API · probe-only update validator",
    description:
      "This result uses this probe’s synthetic Label catalog and sandbox update-only validator.",
  },
  {
    id: "activities",
    label: "Emitted activity history",
    hint: "The selected run’s a2ui-surface events, in order",
    owner:
      "Agent API emits → CopilotKit Runtime forwards → browser AG-UI client receives",
    description:
      "The selected run’s matching a2ui-surface activities, in emission order.",
  },
] as const;

type StageId = (typeof STAGES)[number]["id"];
const TYPED_STAGES: readonly ProbeStage<StageId>[] = STAGES;
const PROBE_ID = "a2ui-express-update-adapter";

function parseTrace(content: unknown): ProbeTrace | undefined {
  if (typeof content !== "string") return;
  try {
    const parsed: unknown = JSON.parse(content);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "probe" in parsed &&
      parsed.probe === "a2ui-express-update-adapter"
    ) {
      return parsed as ProbeTrace;
    }
  } catch {
    return;
  }
}

function getProbeTraces(messages: Message[]): ProbeTrace[] {
  return messages.flatMap((message) => {
    if (message.role !== "tool") {
      return [];
    }

    const parsed = parseTrace(message.content);
    return parsed ? [parsed] : [];
  });
}

function getRunName(messages: Message[]): string {
  const prompt = [...messages]
    .reverse()
    .find((message) => message.role === "user")?.content;
  let promptText = "";
  if (typeof prompt === "string") {
    promptText = prompt;
  } else if (Array.isArray(prompt)) {
    promptText = prompt
      .map((part) => ("text" in part && typeof part.text === "string" ? part.text : ""))
      .filter(Boolean)
      .join(" ");
  }
  const compactPrompt = promptText.replace(/\s+/g, " ").trim();

  return compactPrompt ? compactPrompt.slice(0, 72) : "Express run";
}

export function A2UIExpressUpdateAdapterProbe() {
  const { agent } = useAgent();
  const [selectedStage, setSelectedStage] = useState<StageId>("activities");
  const [isRunManagerOpen, setIsRunManagerOpen] = useState(false);
  const replay = useReplayRunController({
    probeId: PROBE_ID,
    currentKey: CURRENT_REPLAY_SELECTION,
    initialKey: CURRENT_REPLAY_SELECTION,
  });
  const currentRunMessages = useMemo(() => {
    const latestUserMessageIndex = agent.messages.findLastIndex(
      (message) => message.role === "user",
    );
    return latestUserMessageIndex === -1
      ? []
      : agent.messages.slice(latestUserMessageIndex);
  }, [agent.messages]);
  const currentRunTraces = useMemo(
    () => getProbeTraces(currentRunMessages),
    [currentRunMessages],
  );
  const currentRunActivityBatches = useMemo(
    () => getA2UIActivityOperationBatches(currentRunMessages),
    [currentRunMessages],
  );
  const canSaveCurrentRun =
    currentRunMessages.some((message) => message.role === "user") &&
    currentRunTraces.length > 0 &&
    currentRunActivityBatches.length > 0;
  const isGenerating = agent.isRunning;
  const currentRunName = useMemo(
    () => getRunName(currentRunMessages),
    [currentRunMessages],
  );
  const selectedSavedRun =
    replay.selectedEntry?.source === "saved" ? replay.selectedEntry.run : undefined;
  const activeRunMessages = selectedSavedRun?.messages ?? currentRunMessages;
  const activeTraces = useMemo(
    () => getProbeTraces(activeRunMessages),
    [activeRunMessages],
  );
  const trace = activeTraces.at(-1);

  const activityBatches = useMemo(
    () => getA2UIActivityOperationBatches(activeRunMessages),
    [activeRunMessages],
  );
  const replayActivityBatches = useMemo(
    () =>
      selectedSavedRun ? getA2UIActivityOperationBatches(replay.visibleMessages) : [],
    [replay.visibleMessages, selectedSavedRun],
  );
  const replayRendererOperations = useMemo(
    () => [
      {
        version: "1.0",
        createSurface: {
          surfaceId: A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID,
          catalogId: A2UI_UPDATE_ADAPTER_PROBE_CATALOG_ID,
        },
      },
      ...replayActivityBatches.flat(),
    ],
    [replayActivityBatches],
  );

  async function saveCurrentRun(name: string) {
    if (!canSaveCurrentRun || isGenerating) {
      throw new Error("Wait for a completed A2UI run before saving.");
    }
    const run = createReplayRun(currentRunMessages, { probeId: PROBE_ID, name });

    await saveReplayRun(run);
    await replay.refreshSavedRuns();
  }

  async function importSavedRun(run: ReplayRun) {
    const importedRun = {
      ...run,
      id: crypto.randomUUID(),
      probeId: PROBE_ID,
    };
    await saveReplayRun(importedRun);
    await replay.refreshSavedRuns();
  }

  async function deleteSavedRun(run: ReplayRun) {
    await replay.deleteRun(run.id);
    if (replay.selectedEntry?.run.id === run.id) {
      replay.selectRun(CURRENT_REPLAY_SELECTION);
    }
  }

  function selectSavedRun(key: string) {
    replay.selectRun(key, { autoplay: false, position: "start" });
  }

  const hasCurrentRun = currentRunMessages.some((message) => message.role === "user");
  let runStatusTitle = "Ready for a fresh Chat prompt";
  let runStatusDescription =
    "Send a prompt in Chat to create a fresh generation. Its trace and activity will appear as that run completes.";
  if (selectedSavedRun) {
    runStatusTitle = "Saved run selected";
    runStatusDescription = `“${selectedSavedRun.name}” is selected. Replay its events and view the rendered surface in Run workspace.`;
  } else if (hasCurrentRun) {
    runStatusTitle = isGenerating ? "Fresh Chat prompt is running" : "Latest Chat run";
    runStatusDescription = isGenerating
      ? "Trace and activity stages follow the latest prompt. Save it after completion to replay its rendered surface in Run workspace."
      : `Trace and activity stages follow the latest prompt and its ${currentRunActivityBatches.length} ${currentRunActivityBatches.length === 1 ? "activity" : "activities"}. Save it to replay its rendered surface later.`;
  }

  return (
    <section
      aria-labelledby="update-adapter-probe-title"
      className="h-full overflow-y-auto"
    >
      <header className="border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 id="update-adapter-probe-title" className="text-2xl font-semibold">
              Adapt an A2UI Express snapshot into updates
            </h1>
          </div>
          <MermaidDiagramButton diagramId="a2ui-express-update-adapter-probe-flow">
            View flow diagram
          </MermaidDiagramButton>
        </div>
      </header>

      <p className="mt-4 text-sm leading-6 text-slate-600">
        To test follow-up edits across runs, use the{" "}
        <Link
          className="font-medium text-indigo-800 underline"
          href="/probes/a2ui-express-incremental"
        >
          incremental Express probe
        </Link>
        .
      </p>

      <section
        aria-label="Run workspace"
        className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4"
      >
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setIsRunManagerOpen(true)}
          className="rounded-md bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-800"
        >
          Open Run workspace
          {replay.isLoading ? "" : ` · ${replay.savedRuns.length} saved`}
        </button>
        <p className="w-full text-xs leading-5 text-slate-600">
          Replay saved events and inspect their rendered surface, or save, import,
          export, and delete runs.
        </p>
        {replay.error ? (
          <p role="alert" className="w-full text-sm text-rose-700">
            {replay.error}
          </p>
        ) : null}
      </section>
      {isRunManagerOpen ? (
        <A2UIExpressRunManagerDialog
          canSaveCurrentRun={canSaveCurrentRun && !isGenerating}
          currentRunName={currentRunName}
          currentEventIndex={replay.currentIndex}
          isLoading={replay.isLoading}
          isPlaying={replay.isPlaying}
          storageError={replay.error}
          onClose={() => setIsRunManagerOpen(false)}
          onDeleteRun={deleteSavedRun}
          onImportRun={importSavedRun}
          onMoveToEvent={replay.moveToEvent}
          onPauseReplay={replay.pause}
          onReplayFromStart={replay.replayFromStart}
          onSaveCurrentRun={saveCurrentRun}
          onSelectRun={selectSavedRun}
          preview={
            selectedSavedRun ? (
              <GeneratedSurfacePreview
                operations={replayRendererOperations}
                surfaceId={A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID}
                catalog={a2uiUpdateAdapterProbeCatalog}
              />
            ) : (
              <EmptyStage message="Select a saved run to render its events." />
            )
          }
          savedRuns={replay.savedRuns}
          selectedRun={selectedSavedRun}
          selectedRunKey={selectedSavedRun ? replay.selectedKey : ""}
        />
      ) : null}

      <section
        aria-label="Run status"
        className="mt-4 rounded-lg border border-indigo-200 bg-indigo-50/60 p-4"
      >
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800">
          {runStatusTitle}
        </p>
        <p className="mt-1 text-sm text-slate-700">{runStatusDescription}</p>
        {activeTraces.length > 0 ? (
          <p className="mt-1 text-xs text-slate-600">
            This selected run contains {activeTraces.length} probe{" "}
            {activeTraces.length === 1 ? "generation trace" : "generation traces"}.
          </p>
        ) : null}
      </section>

      <ProbeStagePanel
        idPrefix="update-adapter"
        label="Verification stages"
        stages={TYPED_STAGES}
        selectedStage={selectedStage}
        onStageChange={setSelectedStage}
        renderStage={(stage) =>
          renderStage({
            stage: stage.id,
            trace,
            activityBatches,
          })
        }
      />
    </section>
  );
}

function renderStage({
  stage,
  trace,
  activityBatches,
}: {
  stage: StageId;
  trace: ProbeTrace | undefined;
  activityBatches: A2UIOperation[][];
}) {
  if (stage === "activities") {
    return activityBatches.length > 0 ? (
      <JsonPreview value={activityBatches} />
    ) : (
      <EmptyStage message="No emitted A2UI activity yet. Send a fresh prompt in Chat." />
    );
  }

  if (!trace) {
    return <EmptyStage message="No completed generation yet. Send a prompt in Chat." />;
  }

  switch (stage) {
    case "express":
      return (
        <pre className="max-h-[60vh] overflow-auto rounded-lg bg-slate-950 p-4 text-sm text-slate-100">
          {trace.express_source}
        </pre>
      );
    case "snapshot":
      return <JsonPreview value={trace.compiled_snapshot} />;
    case "updates":
      return <JsonPreview value={trace.adapted_operations} />;
    case "validation":
      return <JsonPreview value={trace.update_validation} />;
  }
}

function EmptyStage({ message }: { message: string }) {
  return (
    <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">
      {message}
    </p>
  );
}
