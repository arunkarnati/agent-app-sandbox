"use client";

import { SmokePromptScenario } from "./SmokePromptScenario";
import { getSmokePromptGroupsForProbe } from "@/lib/smokePrompts.mjs";
import type { Message } from "@ag-ui/client";

type ProbeSmokeChecksProps = {
  probeId: string;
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
};

export function ProbeSmokeChecks({
  probeId,
  isReady,
  isRunning,
  onRunPrompt,
  onRunScenario,
}: ProbeSmokeChecksProps) {
  const groups = getSmokePromptGroupsForProbe(probeId);

  if (groups.length === 0) {
    return null;
  }

  return (
    <section aria-label="Smoke checks" className="space-y-5 p-4">
      <header>
        <h2 className="text-sm font-semibold text-slate-900">Smoke checks</h2>
        <p className="mt-1 text-xs leading-5 text-slate-600">
          Prompts run in this probe’s active chat thread. Chat shows each response; your
          scenario progress stays here when you switch tabs.
        </p>
      </header>
      <div className="space-y-5">
        {groups.map((group) => (
          <SmokePromptScenario
            key={group.id}
            group={group}
            isReady={isReady}
            isRunning={isRunning}
            onRunPrompt={onRunPrompt}
            onRunScenario={onRunScenario}
          />
        ))}
      </div>
    </section>
  );
}
