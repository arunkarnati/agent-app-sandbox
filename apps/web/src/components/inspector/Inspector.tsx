"use client";

import type { KeyboardEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import { InspectorDock } from "./InspectorDock";
import { type InspectorPanelId, inspectorPanels } from "./panelRegistry";
import { useReplayMessageSource } from "@/lib/a2ui/replay/replayMessageSource";
import { useAgentPromptRunner } from "@/hooks/useAgentPromptRunner";
import { recordSurfaceActivities } from "@/lib/a2ui/surfaceActivityHistory";
import { dispatchPanelShortcut } from "@/components/navigation/keyboardShortcutCatalog";

const DEFAULT_PANEL_ID: InspectorPanelId = "agent-state";
const REPLAY_PANEL_IDS: InspectorPanelId[] = [
  "express-source",
  "a2ui-payload",
  "surface-history",
];
const DIRECT_AG_UI_BACKEND_PANEL_IDS: InspectorPanelId[] = [
  "agent-state",
  "a2ui-payload",
  "surface-history",
];
const ROUTE_PANEL_SETS = {
  "direct-ag-ui-backend": "direct-ag-ui-backend",
} as const;
type ProbePanelRouteSegment = keyof typeof ROUTE_PANEL_SETS;
const inspectorPanelIds = Object.keys(inspectorPanels) as InspectorPanelId[];
type InspectorProps = {
  panelSet?: "all" | "direct-ag-ui-backend" | "general";
};

function isProbePanelRouteSegment(
  segment: string | null,
): segment is ProbePanelRouteSegment {
  return segment !== null && Object.hasOwn(ROUTE_PANEL_SETS, segment);
}

function getVisiblePanelIds(
  panelSet: NonNullable<InspectorProps["panelSet"]>,
  replayActive: boolean,
  generalPanelIds: InspectorPanelId[],
  probeId: string | null,
) {
  if (panelSet === "general") return generalPanelIds;
  if (panelSet === "direct-ag-ui-backend") return DIRECT_AG_UI_BACKEND_PANEL_IDS;
  if (replayActive) return REPLAY_PANEL_IDS;
  return inspectorPanelIds.filter((panelId) => {
    const panel = inspectorPanels[panelId];
    return (
      panel.scope !== "probe" ||
      (probeId !== null && panel.probeIds?.includes(probeId) === true)
    );
  });
}

function getInspectorDescription(
  replayActive: boolean,
  panelSet: NonNullable<InspectorProps["panelSet"]>,
) {
  if (replayActive) {
    return "Inspect the surface payload and Express source from this recorded run.";
  }
  if (panelSet === "general") {
    return "Quick view of agent state, the agent catalog, developer tools, and system prompt.";
  }
  if (panelSet === "direct-ag-ui-backend") {
    return "Inspect this direct backend session and its A2UI payload.";
  }
  return "Inspect tools, agent state, prompts, and generated UI output.";
}

export function Inspector({ panelSet: requestedPanelSet }: InspectorProps) {
  const selectedProbeSegment = useSelectedLayoutSegment();
  const routePanelSet = isProbePanelRouteSegment(selectedProbeSegment)
    ? ROUTE_PANEL_SETS[selectedProbeSegment]
    : undefined;
  const panelSet = requestedPanelSet ?? routePanelSet ?? "all";
  const {
    agentId,
    isReady,
    isRunning,
    messages: agentMessages,
    runPrompt,
    state,
    threadId,
  } = useAgentPromptRunner();
  const { activeReplay } = useReplayMessageSource();
  const [collapsed, setCollapsed] = useState(true);
  const [activePanelId, setActivePanelId] = useState(DEFAULT_PANEL_ID);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const generalPanelIds = inspectorPanelIds.filter(
    (panelId) => inspectorPanels[panelId].scope !== "probe",
  );
  const replayActive = panelSet === "all" && activeReplay !== undefined;
  const visiblePanelIds = getVisiblePanelIds(
    panelSet,
    replayActive,
    generalPanelIds,
    selectedProbeSegment,
  );
  let selectedPanelId = activePanelId;
  if (!visiblePanelIds.includes(activePanelId)) {
    selectedPanelId = replayActive ? "a2ui-payload" : DEFAULT_PANEL_ID;
  }
  const activePanel = inspectorPanels[selectedPanelId];
  const ActivePanel = activePanel.component;
  const messages = replayActive && activeReplay ? activeReplay.messages : agentMessages;
  useEffect(() => {
    if (!agentId || !threadId) return;
    recordSurfaceActivities({ agentId, threadId, messages: agentMessages });
  }, [agentId, agentMessages, threadId]);
  const panelProps = {
    agentId,
    isReady,
    isRunning,
    messages,
    onRunPrompt:
      !replayActive && (panelSet === "all" || panelSet === "direct-ag-ui-backend")
        ? async (prompt: string) => {
            dispatchPanelShortcut("chat");
            await runPrompt(prompt);
          }
        : undefined,
    state,
  };
  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number;

    switch (event.key) {
      case "ArrowRight":
        nextIndex = (index + 1) % visiblePanelIds.length;
        break;
      case "ArrowLeft":
        nextIndex = (index - 1 + visiblePanelIds.length) % visiblePanelIds.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = visiblePanelIds.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    setActivePanelId(visiblePanelIds[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <InspectorDock
      collapsed={collapsed}
      title="Agent inspector"
      description={getInspectorDescription(replayActive, panelSet)}
      onCollapsedChange={setCollapsed}
    >
      {activeReplay ? (
        <div className="border-b border-indigo-100 bg-indigo-50 px-4 py-2 text-xs text-indigo-900">
          Replay: <span className="font-medium">{activeReplay.name}</span> · event{" "}
          {activeReplay.currentEvent} of {activeReplay.eventCount}
        </div>
      ) : null}
      <div
        className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 px-2 py-2"
        role="tablist"
        aria-label="Inspector panels"
      >
        {visiblePanelIds.map((panelId, index) => {
          const panel = inspectorPanels[panelId];

          return (
            <button
              key={panelId}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              id={`inspector-tab-${panelId}`}
              type="button"
              role="tab"
              aria-selected={selectedPanelId === panelId}
              aria-controls="inspector-panel-content"
              tabIndex={selectedPanelId === panelId ? 0 : -1}
              className={`shrink-0 rounded-lg px-3 py-2 text-sm transition ${
                selectedPanelId === panelId
                  ? "bg-indigo-100 font-medium text-indigo-900"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
              onClick={() => setActivePanelId(panelId)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {panel.label}
            </button>
          );
        })}
      </div>
      <div
        id="inspector-panel-content"
        role="tabpanel"
        aria-labelledby={`inspector-tab-${selectedPanelId}`}
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto p-4"
      >
        <div className="mb-4">
          <h3 className="text-sm font-medium text-slate-800">{activePanel.label}</h3>
          <p className="mt-1 text-xs text-slate-500">{activePanel.description}</p>
          <p className="mt-2 text-xs leading-5 text-slate-600">
            {activePanel.guidance}
          </p>
          {activePanel.docs.length > 0 ? (
            <p className="mt-1 text-xs leading-5 text-slate-600">
              Learn more:{" "}
              {activePanel.docs.map((doc, index) => (
                <span key={doc.href}>
                  {index > 0 && " · "}
                  <a
                    className="text-indigo-700 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-900"
                    href={doc.href}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {doc.label}
                  </a>
                </span>
              ))}
            </p>
          ) : null}
        </div>
        <ActivePanel {...panelProps} />
      </div>
    </InspectorDock>
  );
}
