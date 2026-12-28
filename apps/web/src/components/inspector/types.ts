import type { Message, State } from "@ag-ui/client";
import type { ComponentType } from "react";

export type InspectorPanelProps = {
  agentId?: string;
  isReady: boolean;
  isRunning: boolean;
  messages: Message[];
  onRunPrompt?: (prompt: string) => Promise<void>;
  state: State;
};

export type InspectorPanelScope = "general" | "global" | "probe";

export type InspectorPanelDefinition = {
  id: string;
  scope: InspectorPanelScope;
  probeIds?: readonly string[];
  label: string;
  description: string;
  guidance: string;
  docs: { label: string; href: string }[];
  component: ComponentType<InspectorPanelProps>;
};
