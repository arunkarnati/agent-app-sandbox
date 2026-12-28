"use client";

import { useAgent } from "@copilotkit/react-core/v2";
import Link from "next/link";
import type { Message } from "@ag-ui/client";
import { useMemo, useState } from "react";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import { MermaidDiagramButton } from "@/components/diagrams/MermaidDiagramButton";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { ProbeStagePanel } from "@/components/shared/ProbeStagePanel";
import type { ProbeStage } from "@/components/shared/ProbeStagePanel";
import { getA2UIActivityOperationBatches } from "@/lib/a2ui/a2uiMessages";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import {
  A2UI_INCREMENTAL_EXPRESS_SURFACE_ID,
  SANDBOX_A2UI_CATALOG_ID,
} from "@/lib/a2ui/surfaceConfig";

type IncrementalExpressTrace = {
  probe: "a2ui-express-incremental";
  synthetic: boolean;
  mode: "initial" | "update";
  surface_id: string;
  catalog_id: string;
  prior_activity_count: number;
  prior_operation_count: number;
  express_source: string;
  emitted_operations: A2UIOperation[];
  valid: boolean;
  validation: { sdk_version: string; [key: string]: unknown };
};

const STAGES = [
  {
    id: "history",
    label: "Prior activities",
    hint: "Accepted compiler output from earlier turns",
    owner: "Agent conversation · previous tool results",
    description:
      "The earlier compiler operations remain in the conversation. The backend does not rebuild a target page or diff it against this history.",
  },
  {
    id: "express",
    label: "Model-authored Express",
    hint: "Only the requested edits",
    owner: "Model · SDK-generated Express contract",
    description:
      "Follow-up source uses surface(update=true), stable component IDs, parent child-reference edits, and only changed data paths.",
  },
  {
    id: "operations",
    label: "SDK compiler output",
    hint: "The operations emitted to the frontend",
    owner: "Agent API · A2UI Express compiler",
    description:
      "The SDK compiles the Express update scope directly. No backend target-state diff runs in this probe.",
  },
  {
    id: "validation",
    label: "Cumulative validation",
    hint: "Earlier activities plus this SDK output",
    owner: "Agent API · SDK RendererState",
    description:
      "The SDK validates the accepted operation history against BasicCatalog; this is protocol validation, not a production renderer check.",
  },
  {
    id: "activity",
    label: "Activity history",
    hint: "All updates in this probe thread",
    owner: "Agent API → CopilotKit Runtime → browser AG-UI client",
    description:
      "Activities remain ordered across turns. The surface preview below applies the whole conversation history.",
  },
  {
    id: "surface",
    label: "Current rendered page",
    hint: "Cumulative result across follow-up prompts",
    owner: "Browser · probe-specific A2UI renderer",
    description:
      "Unlike the single-run adapter probe, this preview replays every activity in the current probe thread.",
  },
] as const;

type StageId = (typeof STAGES)[number]["id"];
const TYPED_STAGES: readonly ProbeStage<StageId>[] = STAGES;

function parseTrace(content: unknown): IncrementalExpressTrace | undefined {
  if (typeof content !== "string") return;
  try {
    const parsed: unknown = JSON.parse(content);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "probe" in parsed &&
      parsed.probe === "a2ui-express-incremental"
    ) {
      return parsed as IncrementalExpressTrace;
    }
  } catch {
    return;
  }
}

function getTraces(messages: Message[]): IncrementalExpressTrace[] {
  return messages.flatMap((message) => {
    if (message.role !== "tool") return [];
    const trace = parseTrace(message.content);
    return trace ? [trace] : [];
  });
}

export function A2UIIncrementalExpressProbe() {
  const { agent } = useAgent();
  const [selectedStage, setSelectedStage] = useState<StageId>("surface");
  const traces = useMemo(() => getTraces(agent.messages), [agent.messages]);
  const trace = traces.at(-1);
  const activityBatches = useMemo(
    () => getA2UIActivityOperationBatches(agent.messages),
    [agent.messages],
  );
  const rendererOperations = useMemo<A2UIOperation[]>(
    () => [
      {
        version: "1.0",
        createSurface: {
          surfaceId: A2UI_INCREMENTAL_EXPRESS_SURFACE_ID,
          catalogId: SANDBOX_A2UI_CATALOG_ID,
        },
      },
      ...activityBatches.flat(),
    ],
    [activityBatches],
  );

  return (
    <section
      aria-labelledby="incremental-express-title"
      className="h-full overflow-y-auto"
    >
      <header className="border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 id="incremental-express-title" className="text-2xl font-semibold">
              Test targeted A2UI Express follow-up updates
            </h1>
          </div>
          <MermaidDiagramButton diagramId="a2ui-express-incremental-probe-flow">
            View flow diagram
          </MermaidDiagramButton>
        </div>
      </header>

      <section
        aria-label="Current conversation status"
        className="mt-4 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700"
      >
        {agent.isRunning
          ? "Agent run in progress…"
          : `This thread has ${traces.length} successful Express ${traces.length === 1 ? "compile" : "compiles"} and ${activityBatches.length} ${activityBatches.length === 1 ? "surface update" : "surface updates"}.`}
        {trace ? (
          <span className="ml-2 font-medium">
            Latest run: {trace.mode}; {trace.prior_operation_count} prior operations;{" "}
            {trace.emitted_operations.length} SDK-emitted operations.
          </span>
        ) : null}
      </section>

      <ProbeStagePanel
        idPrefix="incremental-express"
        label="Incremental Express stages"
        stages={TYPED_STAGES}
        selectedStage={selectedStage}
        onStageChange={setSelectedStage}
        renderStage={(stage) =>
          renderStage({
            stage: stage.id,
            trace,
            traces,
            activityBatches,
            rendererOperations,
          })
        }
      />
    </section>
  );
}

export function A2UIIncrementalExpressGuidance() {
  return (
    <section
      aria-label="A2UI Express incremental guidance"
      className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-4 text-sm leading-6 text-slate-700"
    >
      <p className="font-semibold text-indigo-950">Try four prompts in this Chat</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>
          Use the probe tool to create a Text with ID <code>status</code> bound to{" "}
          <code>/status</code>; set it to “Ready”.
        </li>
        <li>
          Use the probe tool to change only <code>/status</code> to “Connected”.
        </li>
        <li>
          Use the probe tool to add a Text with ID <code>notice</code> after
          <code>status</code> that says “Verified”.
        </li>
        <li>
          Use the probe tool to remove <code>notice</code> and keep <code>status</code>.
        </li>
      </ol>
      <p className="mt-2">
        The SDK supplies the Express rules and compiles each source directly into A2UI
        operations. The browser creates an empty surface shell; every model call,
        including the first, uses <code>surface(update=true)</code>. The backend
        validates accepted history but does not build a complete target or run a diff.
        This experimental probe uses BasicCatalog and synthetic content; it does not run
        production application code or the product catalog.
      </p>
      <p className="mt-2">
        Compare the compiler output for the data-only edit, subtree addition, and
        unlink. An unlinked component definition may remain stored in renderer state;
        the page no longer renders it because the parent stops referencing it.
      </p>
      <p className="mt-2">
        The existing{" "}
        <Link
          className="font-medium text-indigo-800 underline"
          href="/probes/a2ui-express-update-adapter"
        >
          Express adapter probe
        </Link>{" "}
        tests a standalone snapshot for one run; this probe tests follow-up edits across
        runs.
      </p>
    </section>
  );
}

function renderStage({
  stage,
  trace,
  traces,
  activityBatches,
  rendererOperations,
}: {
  stage: StageId;
  trace: IncrementalExpressTrace | undefined;
  traces: IncrementalExpressTrace[];
  activityBatches: A2UIOperation[][];
  rendererOperations: A2UIOperation[];
}) {
  if (!trace && stage !== "activity" && stage !== "surface") {
    return <EmptyStage message="Send the first prompt in Chat to create a page." />;
  }

  if (stage === "activity") {
    return activityBatches.length > 0 ? (
      <JsonPreview value={activityBatches} />
    ) : (
      <EmptyStage message="No A2UI updates yet. Send a prompt in Chat." />
    );
  }

  if (stage === "surface") {
    return activityBatches.length > 0 ? (
      <GeneratedSurfacePreview
        operations={rendererOperations}
        surfaceId={A2UI_INCREMENTAL_EXPRESS_SURFACE_ID}
      />
    ) : (
      <EmptyStage message="No rendered page yet. Send a prompt in Chat." />
    );
  }

  if (!trace) return null;

  switch (stage) {
    case "history":
      return (
        <JsonPreview
          value={{
            accepted_tool_results: traces.slice(0, -1).map((prior) => ({
              mode: prior.mode,
              express_source: prior.express_source,
              emitted_operations: prior.emitted_operations,
            })),
          }}
        />
      );
    case "express":
      return (
        <pre className="max-h-[60vh] overflow-auto rounded-lg bg-slate-950 p-4 text-sm text-slate-100">
          {trace.express_source}
        </pre>
      );
    case "operations":
      return <JsonPreview value={trace.emitted_operations} />;
    case "validation":
      return <JsonPreview value={trace.validation} />;
  }
}

function EmptyStage({ message }: { message: string }) {
  return (
    <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">
      {message}
    </p>
  );
}
