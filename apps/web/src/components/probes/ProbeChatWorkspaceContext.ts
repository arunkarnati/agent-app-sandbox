import { createContext, useContext } from "react";
import type { Message } from "@ag-ui/client";

export type ProbeWorkspaceTab = "chat" | "smoke-checks";

export type SmokeRunNotice = {
  returnTargetId: string;
  stepNumber: number;
  status: "running" | "completed" | "failed";
};

export type ProbeWorkspaceContextValue = {
  activeTab: ProbeWorkspaceTab;
  hasSmokeChecks: boolean;
  isReady: boolean;
  isRunning: boolean;
  onRunPrompt: (
    prompt: string,
    returnTargetId: string,
    stepNumber: number,
  ) => Promise<void>;
  onRunScenario: (
    prompt: string,
    returnTargetId: string,
    stepNumber: number,
  ) => Promise<Message[]>;
  completeScenarioRun: (messages: Message[]) => void;
  failScenarioRun: (error: unknown) => void;
  probeId: string;
  smokeRunNotice?: SmokeRunNotice;
  clearSmokeRunNotice: () => void;
  returnToSmokeStep: () => void;
  setActiveTab: (tab: ProbeWorkspaceTab) => void;
  smokeScenarioCount: number;
};

const ProbeChatWorkspaceContext = createContext<ProbeWorkspaceContextValue | null>(
  null,
);

export function useProbeChatWorkspace() {
  const context = useContext(ProbeChatWorkspaceContext);
  if (!context) {
    throw new Error("Probe workspace components must be inside ProbeChatSidebar.");
  }
  return context;
}

export const ProbeChatWorkspaceProvider = ProbeChatWorkspaceContext.Provider;
