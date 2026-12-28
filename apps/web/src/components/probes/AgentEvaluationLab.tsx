"use client";

import { useState } from "react";
import { runProbeScenarioInFreshThread } from "@/components/probes/probeScenarioRunEvents";
import { useAgentPromptRunner } from "@/hooks/useAgentPromptRunner";
import {
  AGENT_EVALUATION_CASES,
  evaluateAgentCase,
  type AgentEvaluationCase,
  type AgentEvaluationCriterionResult,
} from "@/lib/probes/agentEvaluationCases";

type EvaluationRun = {
  completedAt: string;
  criteria?: AgentEvaluationCriterionResult[];
  error?: string;
};

function statusLabel(status: AgentEvaluationCriterionResult["status"]) {
  return status === "passed" ? "PASS" : "FAIL";
}

function getComparisonLabel(
  previous: AgentEvaluationCriterionResult | undefined,
  current: AgentEvaluationCriterionResult,
) {
  if (!previous) return undefined;
  if (previous.status === current.status) return "Unchanged";
  return current.status === "passed" ? "Improved" : "Regressed";
}

function getRunButtonLabel(isRunning: boolean, hasRun: boolean) {
  if (isRunning) return "Running…";
  if (hasRun) return "Run again";
  return "Run case";
}

function EvaluationCaseCard({
  evaluationCase,
  runs,
  isRunning,
  disabled,
  onRun,
}: {
  evaluationCase: AgentEvaluationCase;
  runs: EvaluationRun[];
  isRunning: boolean;
  disabled: boolean;
  onRun: (evaluationCase: AgentEvaluationCase) => void;
}) {
  const currentRun = runs[0];
  const previousRun = runs[1];
  const runButtonLabel = getRunButtonLabel(isRunning, currentRun !== undefined);

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold text-slate-950">{evaluationCase.title}</h2>
          <p className="mt-1 text-sm text-slate-600">{evaluationCase.concept}</p>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onRun(evaluationCase)}
          className="shrink-0 rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {runButtonLabel}
        </button>
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-medium text-indigo-700">
          Show case prompt
        </summary>
        <p className="mt-2 rounded-md bg-slate-50 p-3 text-slate-700">
          {evaluationCase.prompt}
        </p>
      </details>

      {currentRun ? (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Latest run · {new Date(currentRun.completedAt).toLocaleTimeString()}
            </span>
            {previousRun ? (
              <span>Compared with previous run</span>
            ) : (
              <span>Run again to compare</span>
            )}
          </div>
          {currentRun.error ? (
            <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Run could not be evaluated: {currentRun.error}
            </p>
          ) : null}
          <ul className="mt-3 space-y-2">
            {currentRun.criteria?.map((criterion) => {
              const previous = previousRun?.criteria?.find(
                (item) => item.id === criterion.id,
              );
              const changed = getComparisonLabel(previous, criterion);
              const statusClassName =
                criterion.status === "passed" ? "text-emerald-700" : "text-rose-700";
              return (
                <li key={criterion.id} className="rounded-md bg-slate-50 px-3 py-2">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <span className="text-sm font-medium text-slate-800">
                      {criterion.label}
                    </span>
                    <span className={`text-xs font-semibold ${statusClassName}`}>
                      {statusLabel(criterion.status)}
                      {changed ? ` · ${changed}` : ""}
                    </span>
                  </div>
                  <p className="mt-1 break-words text-xs text-slate-600">
                    {criterion.evidence}
                  </p>
                  {criterion.messageIds?.length ? (
                    <p className="mt-1 break-all font-mono text-[10px] text-slate-400">
                      Message: {criterion.messageIds.join(", ")}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-slate-600">
            Human review: {evaluationCase.humanReview}
          </p>
        </div>
      ) : null}
    </section>
  );
}

export function AgentEvaluationLabGuidance() {
  return (
    <p>
      Run a small synthetic agent task, inspect the evidence behind each criterion, then
      run it again to compare what changed. Automated checks cover visible tool calls
      and trace activity; response quality still needs human review.
    </p>
  );
}

export function AgentEvaluationLab() {
  const { isReady, isRunning } = useAgentPromptRunner();
  const [runsByCase, setRunsByCase] = useState<Record<string, EvaluationRun[]>>({});
  const [runningCaseId, setRunningCaseId] = useState<string>();

  async function runCase(evaluationCase: AgentEvaluationCase) {
    setRunningCaseId(evaluationCase.id);
    try {
      const messages = await runProbeScenarioInFreshThread(evaluationCase.prompt);
      const run: EvaluationRun = {
        completedAt: new Date().toISOString(),
        criteria: evaluateAgentCase(evaluationCase, messages),
      };
      setRunsByCase((current) => ({
        ...current,
        [evaluationCase.id]: [run, ...(current[evaluationCase.id] ?? [])].slice(0, 2),
      }));
    } catch (error) {
      const run: EvaluationRun = {
        completedAt: new Date().toISOString(),
        error: error instanceof Error ? error.message : "Unknown run error.",
      };
      setRunsByCase((current) => ({
        ...current,
        [evaluationCase.id]: [run, ...(current[evaluationCase.id] ?? [])].slice(0, 2),
      }));
    } finally {
      setRunningCaseId(undefined);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-50">
      <div className="border-b border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
        Each run starts a fresh chat and calls the configured live agent with synthetic
        sample data. The latest two runs per case stay in this page’s memory for
        comparison.
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {!isReady ? (
          <p
            className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
            role="status"
          >
            Waiting for the probe agent to become ready.
          </p>
        ) : null}
        {AGENT_EVALUATION_CASES.map((evaluationCase) => (
          <EvaluationCaseCard
            key={evaluationCase.id}
            evaluationCase={evaluationCase}
            runs={runsByCase[evaluationCase.id] ?? []}
            isRunning={runningCaseId === evaluationCase.id}
            disabled={!isReady || isRunning || runningCaseId !== undefined}
            onRun={(selectedCase) => void runCase(selectedCase)}
          />
        ))}
      </div>
    </div>
  );
}
