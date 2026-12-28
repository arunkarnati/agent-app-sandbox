"use client";

import { CopilotChat, CopilotSidebarView } from "@copilotkit/react-core/v2";
import type { Message } from "@ag-ui/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import { useProbeSessionControls } from "@/components/probes/ProbeSessionScope";
import { listenForStartFreshChatCommand } from "@/components/probes/probeSessionCommandEvents";
import { listenForProbeScenarioRuns } from "@/components/probes/probeScenarioRunEvents";
import { useAgentPromptRunner } from "@/hooks/useAgentPromptRunner";
import { getSmokePromptGroupsForProbe } from "@/lib/smokePrompts.mjs";
import {
  ProbeChatWorkspaceProvider,
  type ProbeWorkspaceContextValue,
  type ProbeWorkspaceTab,
  type SmokeRunNotice,
} from "./ProbeChatWorkspaceContext";
import {
  ProbeWorkspaceChatInput,
  ProbeWorkspaceChatView,
  ProbeWorkspaceMessageViewSlot,
} from "./ProbeChatWorkspaceView";

export function ProbeChatSidebar() {
  const [activeTab, setActiveTab] = useState<ProbeWorkspaceTab>("chat");
  const [smokeRunNotice, setSmokeRunNotice] = useState<SmokeRunNotice>();
  const pendingSmokeTarget = useRef<string | undefined>(undefined);
  const pendingScenarioRun = useRef<
    | { resolve: (messages: Message[]) => void; reject: (error: unknown) => void }
    | undefined
  >(undefined);
  const { rerunInNewChat, startFreshChat } = useProbeSessionControls();
  const { isReady, isRunning, runPrompt } = useAgentPromptRunner();
  const probeId = useSelectedLayoutSegment() ?? "probe";
  const smokeScenarioCount = getSmokePromptGroupsForProbe(probeId).length;
  const hasSmokeChecks = smokeScenarioCount > 0;

  useEffect(
    () =>
      listenForStartFreshChatCommand((request) => {
        if (isRunning) {
          request.onUnavailable();
          return;
        }
        startFreshChat();
        request.onStarted();
      }),
    [isRunning, startFreshChat],
  );

  useEffect(() => {
    if (activeTab !== "smoke-checks" || !pendingSmokeTarget.current) return;
    const target = document.getElementById(pendingSmokeTarget.current);
    target?.scrollIntoView({ block: "nearest" });
    target?.focus({ preventScroll: true });
    pendingSmokeTarget.current = undefined;
  }, [activeTab]);

  const runScenarioInFreshThread = useCallback(
    (prompt: string) => {
      if (!isReady) {
        return Promise.reject(new Error("The probe agent is not ready yet."));
      }
      if (isRunning || pendingScenarioRun.current) {
        return Promise.reject(new Error("Wait for the current agent run to finish."));
      }

      setActiveTab("chat");
      return new Promise<Message[]>((resolve, reject) => {
        pendingScenarioRun.current = { resolve, reject };
        rerunInNewChat(prompt);
      });
    },
    [isReady, isRunning, rerunInNewChat],
  );

  useEffect(
    () =>
      listenForProbeScenarioRuns((request) => {
        void runScenarioInFreshThread(request.prompt).then(
          request.resolve,
          request.reject,
        );
      }),
    [runScenarioInFreshThread],
  );

  async function runSmokePrompt(
    prompt: string,
    returnTargetId: string,
    stepNumber: number,
  ) {
    setSmokeRunNotice({ returnTargetId, stepNumber, status: "running" });
    setActiveTab("chat");
    try {
      await runPrompt(prompt);
      setSmokeRunNotice({ returnTargetId, stepNumber, status: "completed" });
    } catch (error) {
      setSmokeRunNotice({ returnTargetId, stepNumber, status: "failed" });
      throw error;
    }
  }

  function runSmokeScenario(
    prompt: string,
    returnTargetId: string,
    stepNumber: number,
  ) {
    setSmokeRunNotice({ returnTargetId, stepNumber, status: "running" });
    return runScenarioInFreshThread(prompt);
  }

  function completeScenarioRun(messages: Message[]) {
    const pending = pendingScenarioRun.current;
    if (!pending) return;
    pendingScenarioRun.current = undefined;
    setSmokeRunNotice((current) =>
      current ? { ...current, status: "completed" } : current,
    );
    pending.resolve(messages);
  }

  function failScenarioRun(error: unknown) {
    const pending = pendingScenarioRun.current;
    if (!pending) return;
    pendingScenarioRun.current = undefined;
    setSmokeRunNotice((current) =>
      current ? { ...current, status: "failed" } : current,
    );
    pending.reject(error);
  }

  function clearSmokeRunNotice() {
    setSmokeRunNotice(undefined);
  }

  function returnToSmokeStep() {
    if (!smokeRunNotice) return;
    pendingSmokeTarget.current = smokeRunNotice.returnTargetId;
    setActiveTab("smoke-checks");
    setSmokeRunNotice(undefined);
  }

  const workspaceContext: ProbeWorkspaceContextValue = {
    activeTab,
    hasSmokeChecks,
    isReady,
    isRunning,
    onRunPrompt: runSmokePrompt,
    onRunScenario: runSmokeScenario,
    completeScenarioRun,
    failScenarioRun,
    probeId,
    setActiveTab,
    smokeRunNotice,
    clearSmokeRunNotice,
    returnToSmokeStep,
    smokeScenarioCount,
  };

  return (
    <ProbeChatWorkspaceProvider value={workspaceContext}>
      <CopilotChat
        isModalDefaultOpen
        chatView={ProbeWorkspaceChatView}
        welcomeScreen={CopilotSidebarView.WelcomeScreen}
        labels={{
          modalHeaderTitle: "Probe workspace",
          assistantMessageToolbarInspectorTitle: "Open local CopilotKit Inspector",
        }}
        messageView={ProbeWorkspaceMessageViewSlot}
        input={ProbeWorkspaceChatInput}
      />
    </ProbeChatWorkspaceProvider>
  );
}
