"use client";

import { A2UICatalogBrowser } from "@/components/probes/A2UICatalogBrowser";
import { useAgentPromptRunner } from "@/hooks/useAgentPromptRunner";

export function ProbeA2UICatalogTab({ probeId }: { probeId: string }) {
  const { isReady, isRunning, runPrompt } = useAgentPromptRunner();
  return (
    <A2UICatalogBrowser
      probeId={probeId}
      isReady={isReady}
      isRunning={isRunning}
      onRunPrompt={runPrompt}
    />
  );
}
