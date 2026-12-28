import { AgentStatePanel } from "./panels/AgentStatePanel";
import { CapabilitiesPanel } from "./panels/CapabilitiesPanel";
import { SystemPromptPanel } from "./panels/SystemPromptPanel";
import { ExpressSourcePanel } from "./panels/ExpressSourcePanel";
import { A2UIPayloadPanel } from "./panels/A2UIPayloadPanel";
import { AgentFlowPanel } from "./panels/AgentFlowPanel";
import { SurfaceHistoryPanel } from "./panels/SurfaceHistoryPanel";
import type { InspectorPanelDefinition } from "./types";

export const inspectorPanels = {
  "agent-state": {
    scope: "general",
    label: "Agent state",
    description: "Agent readiness, run status, message count, and shared state.",
    guidance:
      "Ready means the frontend is bound to the agent. It does not confirm backend or model health. Run status shows whether a request is active.",
    docs: [
      {
        label: "CopilotKit useAgent readiness",
        href: "https://docs.copilotkit.ai/reference/v2/hooks/useAgent",
      },
      {
        label: "AG-UI state management",
        href: "https://docs.ag-ui.com/concepts/state",
      },
    ],
    component: AgentStatePanel,
  },
  capabilities: {
    scope: "general",
    label: "Agent catalog",
    description: "Registered tools, skills, and subagents in the Agent API.",
    guidance:
      "Registered means the capability is present in the Agent API. Available reflects agent readiness; Gemini connectivity is not checked.",
    docs: [],
    component: CapabilitiesPanel,
  },
  "agent-flow": {
    scope: "probe",
    probeIds: ["subagent-listing-brief"],
    label: "Agent flow",
    description: "Parent delegation and child agent steps from the latest run.",
    guidance:
      "The parent calls delegate_listing_research, which runs listing_research_agent with its own history. The child step updates stream into this panel; the parent receives the structured result after the child finishes.",
    docs: [
      {
        label: "Pydantic AI agent delegation",
        href: "https://ai.pydantic.dev/multi-agent-applications/#agent-delegation",
      },
    ],
    component: AgentFlowPanel,
  },
  "system-prompt": {
    scope: "general",
    label: "System prompt",
    description: "Instructions attached to each backend run.",
    guidance:
      "Compare these instructions with the agent's behavior. The backend loads them at startup, so restart it after editing the prompt.",
    docs: [
      {
        label: "Pydantic AI system prompts",
        href: "https://pydantic.dev/docs/ai/core-concepts/agent/#system-prompts",
      },
    ],
    component: SystemPromptPanel,
  },
  "express-source": {
    scope: "probe",
    probeIds: [
      "a2ui-chat-and-preview",
      "a2ui-custom-catalog",
      "a2ui-express-update-adapter",
      "a2ui-express-incremental",
      "a2ui-express-page-builder",
      "a2ui-template-cache",
      "a2ui-run-replay",
    ],
    label: "Express source",
    description:
      "Compare backend-authored templates and model-generated sources, with the latest template selected by default.",
    guidance:
      "Backend-authored templates load from the backend even before a run. Choose a different template when multiple sources are available. The panes appear side by side when the panel is wide and stack when it is narrow. Compare reusable structure and bindings with the compiled operations in A2UI payload.",
    docs: [
      {
        label: "A2UI Express syntax",
        href: "https://github.com/a2ui-project/a2ui/blob/main/specification/proposals/express/a2ui_express.md",
      },
    ],
    component: ExpressSourcePanel,
  },
  "a2ui-payload": {
    scope: "probe",
    probeIds: [
      "direct-ag-ui-backend",
      "a2ui-chat-and-preview",
      "a2ui-custom-catalog",
      "a2ui-express-update-adapter",
      "a2ui-express-incremental",
      "a2ui-express-page-builder",
      "a2ui-macros",
      "a2ui-template-cache",
      "a2ui-run-replay",
    ],
    label: "A2UI payload",
    description:
      "Latest A2UI operations sent to the generated surface preview, with current-run JSON download.",
    guidance:
      "Run an A2UI prompt in a probe to inspect its operations. For Express and template runs, check that structure arrives before data updates.",
    docs: [
      { label: "A2UI messages", href: "https://a2ui.org/concepts/messages/" },
      {
        label: "CopilotKit A2UI guide",
        href: "https://docs.copilotkit.ai/generative-ui/a2ui",
      },
    ],
    component: A2UIPayloadPanel,
  },
  "surface-history": {
    scope: "global",
    label: "Surface history",
    description: "Streamed A2UI activity snapshots grouped by thread and surface.",
    guidance:
      "Each changed activity snapshot is captured as it arrives. The in-memory history survives probe navigation, clears on page reload, and does not replay or alter the active surface.",
    docs: [{ label: "A2UI messages", href: "https://a2ui.org/concepts/messages/" }],
    component: SurfaceHistoryPanel,
  },
} satisfies Record<string, Omit<InspectorPanelDefinition, "id">>;

export type InspectorPanelId = keyof typeof inspectorPanels;
