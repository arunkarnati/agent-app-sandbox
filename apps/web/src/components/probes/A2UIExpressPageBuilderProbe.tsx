"use client";

import { useAgent, useDefaultRenderTool } from "@copilotkit/react-core/v2";
import { useMemo, useState } from "react";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import { MermaidDiagramButton } from "@/components/diagrams/MermaidDiagramButton";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { ProbeStagePanel } from "@/components/shared/ProbeStagePanel";
import type { ProbeStage } from "@/components/shared/ProbeStagePanel";
import { getA2UIActivityUpdates } from "@/lib/a2ui/a2uiMessages";
import {
  A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
  SANDBOX_A2UI_CATALOG_ID,
} from "@/lib/a2ui/surfaceConfig";
import {
  getPageBuilderTraces,
  getSectionProgress,
  getSurfaceHistory,
} from "@/components/probes/a2uiExpressPageBuilderState";
import type {
  ExpressPageBuilderTrace,
  SectionProgress,
} from "@/components/probes/a2uiExpressPageBuilderState";

const STAGES = [
  {
    id: "workflow",
    label: "Production workflow",
    hint: "New page first → existing-page edit second",
    owner: "Probe · two distinct designer contracts",
    description:
      "build_express_page creates a scaffold, direct section updates, and a scoped review; render_express_page_update compiles targeted edits against accepted SDK state.",
  },
  {
    id: "scaffold",
    label: "Backend scaffold",
    hint: "Stable root and section wrappers",
    owner: "Agent API · page-builder tool",
    description:
      "The backend publishes the root, section wrappers, and loading labels before asking designers to fill the sections.",
  },
  {
    id: "section-express",
    label: "Section Express updates",
    hint: "Generated independently in parallel",
    owner: "Agent API · section designers",
    description:
      "Each section designer emits direct updates against the scaffold. IDs and data paths stay in the assigned section; no local-root remapping is needed.",
  },
  {
    id: "section-updates",
    label: "Section updates",
    hint: "Wrapper preserved; sibling sections untouched",
    owner: "Agent API · A2UI SDK",
    description:
      "The SDK compiles each section's direct update Express against the scaffold. The backend enforces component-reference and data-path scope before emitting it.",
  },
  {
    id: "review",
    label: "Final page review",
    hint: "Zero or more section-local corrections",
    owner: "Agent API · final reviewer",
    description:
      "After all fills succeed, a reviewer can return section-scoped Express corrections. No correction is needed for a complete page.",
  },
  {
    id: "follow-up",
    label: "Targeted page edit",
    hint: "Only changed components and data paths",
    owner: "Agent API · existing-page designer",
    description:
      "The model reads prior accepted A2UI history and authors only the requested component and data updates in Express.",
  },
  {
    id: "direct-updates",
    label: "Compiled A2UI updates",
    hint: "No full-target diff",
    owner: "Agent API · A2UI SDK",
    description:
      "The SDK applies Express directly to renderer state reconstructed from accepted activities. The backend publishes the resulting updates.",
  },
  {
    id: "validation",
    label: "Renderer-state validation",
    hint: "Scaffold + fills + follow-up replayed in order",
    owner: "Agent API · sandbox BasicCatalog validator",
    description:
      "The SDK replays accepted updates on one frontend-owned BasicCatalog surface. This is not the production product catalog or validator.",
  },
] as const;

type StageId = (typeof STAGES)[number]["id"];
const TYPED_STAGES: readonly ProbeStage<StageId>[] = STAGES;

export function A2UIExpressPageBuilderProbe() {
  const { agent } = useAgent();
  useDefaultRenderTool();
  const [selectedStage, setSelectedStage] = useState<StageId>("workflow");
  const traces = useMemo(() => getPageBuilderTraces(agent.messages), [agent.messages]);
  const buildTrace = [...traces].reverse().find((trace) => trace.mode === "page-build");
  const followUpTrace = [...traces]
    .reverse()
    .find((trace) => trace.mode === "targeted-update");
  const activityUpdates = useMemo(
    () => getA2UIActivityUpdates(agent.messages),
    [agent.messages],
  );
  const sectionProgress = useMemo(
    () => getSectionProgress(activityUpdates, agent.messages),
    [activityUpdates, agent.messages],
  );
  const surfaceHistory = useMemo(
    () => getSurfaceHistory(activityUpdates),
    [activityUpdates],
  );
  return (
    <section
      aria-labelledby="express-page-builder-title"
      className="h-full overflow-y-auto"
    >
      <header className="border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 id="express-page-builder-title" className="text-2xl font-semibold">
              Build and revise a page with A2UI Express
            </h1>
          </div>
          <MermaidDiagramButton diagramId="a2ui-express-page-builder-probe-flow">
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
          : `This thread has ${traces.length} successful page workflow ${traces.length === 1 ? "run" : "runs"} and ${surfaceHistory.length} surface ${surfaceHistory.length === 1 ? "update" : "updates"}.`}
        {followUpTrace && (
          <span className="ml-2 font-medium">
            Follow-up: {followUpTrace.prior_component_ids?.length ?? 0} prior →{" "}
            {followUpTrace.resulting_component_ids?.length ?? 0} resulting components;{" "}
            {followUpTrace.emitted_operations.length} emitted operations.
          </span>
        )}
        {!followUpTrace && buildTrace && (
          <span className="ml-2 font-medium">
            Page build:{" "}
            {buildTrace.sections?.filter((section) => section.status === "completed")
              .length ?? 0}{" "}
            sections completed.
          </span>
        )}
      </section>

      <SectionProgressPanel sections={sectionProgress} isRunning={agent.isRunning} />
      <p className="mt-2 text-xs text-slate-500">
        Designers run in parallel; the probe spaces section updates 900 ms apart so each
        result and its completion order are visible.
      </p>

      <section
        aria-label="Generated surface workspace"
        className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,0.8fr)]"
      >
        <section className="min-w-0 rounded-lg border border-slate-200 bg-white p-3">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Current surface</h2>
          {surfaceHistory.length > 0 ? (
            <GeneratedSurfacePreview
              messages={agent.messages}
              surfaceId={A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID}
              surfaceBootstrap={{
                protocolVersion: "1.0",
                catalogId: SANDBOX_A2UI_CATALOG_ID,
              }}
            />
          ) : (
            <EmptyStage message="The generated page will appear here as the agent builds it." />
          )}
        </section>
        <SurfaceHistoryPanel history={surfaceHistory} />
      </section>

      <ProbeStagePanel
        idPrefix="express-page-builder"
        label="Page-builder and follow-up stages"
        stages={TYPED_STAGES}
        selectedStage={selectedStage}
        onStageChange={setSelectedStage}
        renderStage={(stage) =>
          renderStage({
            stage: stage.id,
            buildTrace,
            followUpTrace,
          })
        }
      />
    </section>
  );
}

export function A2UIExpressPageBuilderGuidance() {
  return (
    <section
      aria-label="A2UI Express page builder guidance"
      className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-4 text-sm leading-6 text-slate-700"
    >
      <h2 className="font-semibold text-indigo-950">Try both workflows</h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>
          Start a fresh chat, then create a page with Greeting (“Hello”) and Status
          (“Ready”) sections.
        </li>
        <li>Add a “Hello world” card below the sections, keeping their content.</li>
      </ol>
      <p className="mt-2">
        New pages use a backend-created scaffold with section-scoped Express updates.
        Existing-page edits compile targeted Express against accepted A2UI history. This
        probe uses BasicCatalog components as synthetic stand-ins for production catalog
        components; it does not run production application code or its validator.
      </p>
    </section>
  );
}

function renderStage({
  stage,
  buildTrace,
  followUpTrace,
}: {
  stage: StageId;
  buildTrace: ExpressPageBuilderTrace | undefined;
  followUpTrace: ExpressPageBuilderTrace | undefined;
}) {
  if (stage === "workflow") {
    return (
      <JsonPreview
        value={{
          new_page:
            buildTrace?.mode ?? "Send the first prompt in Chat to build a scaffold.",
          existing_page_edit:
            followUpTrace?.mode ?? "Send the follow-up prompt after the page build.",
        }}
      />
    );
  }
  if (stage === "scaffold") {
    return buildTrace ? (
      <JsonPreview value={buildTrace.scaffold_operations ?? []} />
    ) : (
      <EmptyStage message="The scaffold appears after the first prompt." />
    );
  }
  if (stage === "section-express") {
    return buildTrace ? (
      <div className="space-y-3">
        {buildTrace.sections?.map((section) => (
          <section
            key={section.section_id}
            className="rounded-lg border border-slate-200 bg-white p-3"
          >
            <h2 className="font-semibold text-slate-900">
              {section.section_id} · {section.heading} · {section.status}
            </h2>
            {section.express_source && (
              <pre className="mt-2 overflow-auto rounded-lg bg-slate-950 p-3 text-sm text-slate-100">
                {section.express_source}
              </pre>
            )}
            {!section.express_source && section.error && (
              <p className="mt-2 text-sm text-rose-700">{section.error}</p>
            )}
          </section>
        ))}
      </div>
    ) : (
      <EmptyStage message="Section Express updates appear after the scaffold is built." />
    );
  }
  if (stage === "section-updates") {
    return buildTrace ? (
      <JsonPreview
        value={
          buildTrace.sections?.map((section) => ({
            section_id: section.section_id,
            emitted_operations: section.emitted_operations,
            validation: section.validation,
            status: section.status,
          })) ?? []
        }
      />
    ) : (
      <EmptyStage message="Section updates appear after section fills complete." />
    );
  }
  if (stage === "review") {
    return buildTrace ? (
      <JsonPreview value={buildTrace.final_review ?? { status: "not recorded" }} />
    ) : (
      <EmptyStage message="The final review runs after all section fills succeed." />
    );
  }
  if (stage === "follow-up") {
    return followUpTrace ? (
      <div className="space-y-3">
        <JsonPreview
          value={{
            prior_component_ids: followUpTrace.prior_component_ids,
            prior_data_model: followUpTrace.prior_state?.data_model,
          }}
        />
        <pre className="overflow-auto rounded-lg bg-slate-950 p-4 text-sm text-slate-100">
          {followUpTrace.express_source}
        </pre>
        <JsonPreview value={followUpTrace.compiled_operations} />
      </div>
    ) : (
      <EmptyStage message="The targeted Express edit appears after the follow-up prompt." />
    );
  }
  if (stage === "direct-updates") {
    return followUpTrace ? (
      <JsonPreview value={followUpTrace.emitted_operations} />
    ) : (
      <EmptyStage message="Compiled updates appear after the follow-up prompt." />
    );
  }
  const latestValidation = followUpTrace?.validation ?? buildTrace?.validation;
  return latestValidation ? (
    <JsonPreview value={latestValidation} />
  ) : (
    <EmptyStage message="Validation appears after the first accepted activity." />
  );
}

function EmptyStage({ message }: { message: string }) {
  return (
    <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">
      {message}
    </p>
  );
}

function SectionProgressPanel({
  sections,
  isRunning,
}: {
  sections: SectionProgress[];
  isRunning: boolean;
}) {
  if (sections.length === 0) {
    return (
      <section
        aria-label="Parallel section progress"
        className="mt-3 rounded-lg border border-dashed border-indigo-200 bg-indigo-50/40 p-3 text-sm text-slate-600"
      >
        Section progress will appear here after the page scaffold is emitted.
      </section>
    );
  }

  const completed = sections.filter((section) => section.status === "populated").length;
  const failed = sections.filter((section) => section.status === "failed").length;
  return (
    <section
      aria-label="Parallel section progress"
      aria-live="polite"
      className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-indigo-950">
          Parallel section progress
        </h2>
        <p className="text-xs text-slate-600">
          {completed} of {sections.length} populated
          {failed > 0 ? ` · ${failed} failed` : ""}
          {isRunning && completed + failed < sections.length
            ? " · designers still working"
            : ""}
        </p>
      </div>
      <ol className="mt-2 grid gap-2 sm:grid-cols-2">
        {sections.map((section) => {
          const completionOrder = section.completionOrder;
          const finished = section.status === "populated";
          const failed = section.status === "failed";
          let progressLabel = "Designing…";
          if (failed) {
            progressLabel = "Failed";
          } else if (finished && completionOrder !== undefined) {
            progressLabel = `Populated · ${completionOrder}${ordinalSuffix(completionOrder)}`;
          } else if (finished) {
            progressLabel = "Populated";
          }
          const sectionClassName = {
            designing: "border-indigo-100 bg-white/70 text-slate-600",
            populated: "border-emerald-200 bg-white text-slate-800",
            failed: "border-rose-200 bg-rose-50 text-rose-950",
          }[section.status];
          const progressClassName = {
            designing: "text-indigo-700",
            populated: "text-emerald-700",
            failed: "text-rose-800",
          }[section.status];
          return (
            <li
              key={section.sectionId}
              className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm ${sectionClassName}`}
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{section.heading}</p>
                {failed && section.error && (
                  <p className="mt-1 text-xs leading-5 text-rose-800">
                    {section.error}
                  </p>
                )}
              </div>
              <span className={`shrink-0 text-xs ${progressClassName}`}>
                {progressLabel}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function SurfaceHistoryPanel({
  history,
}: {
  history: ReturnType<typeof getSurfaceHistory>;
}) {
  return (
    <section
      aria-label="Surface history"
      className="min-w-0 rounded-lg border border-slate-200 bg-white p-3"
    >
      <header className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">Surface history</h2>
        <span className="text-xs text-slate-500">Newest first</span>
      </header>
      {history.length > 0 ? (
        <ol aria-live="polite" className="max-h-[32rem] space-y-2 overflow-y-auto">
          {[...history].reverse().map((entry) => (
            <li
              key={entry.id}
              className="rounded-md border border-slate-200 bg-slate-50 p-3"
            >
              <p className="text-sm font-medium text-slate-800">{entry.label}</p>
              <p className="mt-1 text-xs text-slate-600">
                Update {entry.id} · {entry.operationCount}{" "}
                {entry.operationCount === 1 ? "operation" : "operations"}
                {entry.componentCount > 0 && (
                  <>
                    {" "}
                    · {entry.componentCount}{" "}
                    {entry.componentCount === 1 ? "component" : "components"} changed
                  </>
                )}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyStage message="Surface updates will appear here as the agent builds the page." />
      )}
    </section>
  );
}

function ordinalSuffix(value: number) {
  const lastTwo = value % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return "th";
  if (value % 10 === 1) return "st";
  if (value % 10 === 2) return "nd";
  if (value % 10 === 3) return "rd";
  return "th";
}
