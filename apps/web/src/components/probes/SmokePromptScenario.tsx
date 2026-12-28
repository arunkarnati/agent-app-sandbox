import { useState, useSyncExternalStore } from "react";
import type { smokePromptGroups } from "@/lib/smokePrompts.mjs";
import type { Message } from "@ag-ui/client";
import { copyTextToClipboard } from "@/lib/browser/clipboard";
import {
  evaluateSmokeScenario,
  type SmokeCriterionResult,
} from "@/lib/smokeScenarioEvidence";

function subscribeToHydration() {
  return () => {};
}

function getHydratedSnapshot() {
  return true;
}

function getServerHydrationSnapshot() {
  return false;
}

type SmokePromptScenarioProps = {
  group: (typeof smokePromptGroups)[number];
  isReady: boolean;
  isRunning: boolean;
  onRunPrompt?: (
    prompt: string,
    returnTargetId: string,
    stepNumber: number,
  ) => Promise<void>;
  onRunScenario?: (
    prompt: string,
    returnTargetId: string,
    stepNumber: number,
  ) => Promise<Message[]>;
};

type SmokePromptStep = (typeof smokePromptGroups)[number]["steps"][number];

function getResultStatusClassName(status: SmokeCriterionResult["status"]) {
  if (status === "passed") return "bg-emerald-100 text-emerald-800";
  if (status === "failed") return "bg-rose-100 text-rose-800";
  return "bg-slate-100 text-slate-600";
}

function getRunButtonLabel(step: SmokePromptStep, isRunning: boolean) {
  if (isRunning) return "Running…";
  if (step.kind === "prompt" && step.criteria?.length) {
    return "Run scenario in fresh thread";
  }
  return "Run prompt";
}

export function SmokePromptScenario({
  group,
  isReady,
  isRunning,
  onRunPrompt,
  onRunScenario,
}: SmokePromptScenarioProps) {
  const hasMounted = useSyncExternalStore(
    subscribeToHydration,
    getHydratedSnapshot,
    getServerHydrationSnapshot,
  );
  const [activePromptId, setActivePromptId] = useState<string>();
  const [runResults, setRunResults] = useState<Record<string, string>>({});
  const [criterionResults, setCriterionResults] = useState<
    Record<string, SmokeCriterionResult[]>
  >({});
  const [confirmedChecks, setConfirmedChecks] = useState<Record<string, boolean>>({});
  const [copyStatus, setCopyStatus] = useState("");

  const checkIds = group.steps.flatMap((step) =>
    step.kind === "action"
      ? [`${step.id}:action`]
      : step.checks.map((_, index) => `${step.id}:check:${index}`),
  );
  const confirmedCount = checkIds.filter((id) => confirmedChecks[id]).length;
  const totalChecks = checkIds.length;
  const showSetup = group.setup !== `Open /probes/${group.probeId}.`;

  async function runPrompt(id: string, prompt: string, stepNumber: number) {
    const step = group.steps.find((candidate) => candidate.id === id);
    const runScenario =
      step?.kind === "prompt" && step.criteria?.length ? onRunScenario : undefined;
    if (!runScenario && !onRunPrompt) {
      return;
    }

    setActivePromptId(id);
    setRunResults((current) => ({ ...current, [id]: "Running…" }));
    setCriterionResults((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
    try {
      if (runScenario && step?.kind === "prompt") {
        const messages = await runScenario(
          prompt,
          `smoke-step-${group.id}-${id}`,
          stepNumber,
        );
        setCriterionResults((current) => ({
          ...current,
          [id]: evaluateSmokeScenario(step, messages),
        }));
      } else if (onRunPrompt) {
        await onRunPrompt(prompt, `smoke-step-${group.id}-${id}`, stepNumber);
      }
      setRunResults((current) => ({ ...current, [id]: "Agent run completed." }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Agent run failed.";
      setRunResults((current) => ({ ...current, [id]: `Run failed: ${message}` }));
      if (runScenario && step?.kind === "prompt") {
        setCriterionResults((current) => ({
          ...current,
          [id]: (step.criteria ?? []).map((criterion) => ({
            id: criterion.id,
            label: criterion.label,
            status: "not-evaluated",
            evidence: "Agent run failed before evidence could be evaluated.",
          })),
        }));
      }
    } finally {
      setActivePromptId(undefined);
    }
  }

  async function copyPrompt(id: string, prompt: string) {
    try {
      await copyTextToClipboard(prompt);
      setCopyStatus(`${id}: prompt copied`);
    } catch {
      setCopyStatus(`${id}: copy failed`);
    }
  }

  function setCheckConfirmed(checkId: string, checked: boolean) {
    setConfirmedChecks((current) => ({ ...current, [checkId]: checked }));
  }

  function getConfirmationClassName(checked: boolean) {
    return `flex items-start gap-2 rounded-md border px-2 py-1.5 text-xs leading-5 ${
      checked
        ? "border-emerald-200 bg-emerald-50/70 text-slate-700"
        : "border-transparent text-slate-600 hover:bg-slate-50"
    }`;
  }

  function renderStepContent(step: SmokePromptStep, stepNumber: number) {
    if (step.kind === "action") {
      return (
        <div className="space-y-3">
          <p className="text-sm leading-6 text-slate-800">{step.action}</p>
          <label
            className={getConfirmationClassName(
              confirmedChecks[`${step.id}:action`] ?? false,
            )}
          >
            <input
              id={`smoke-action-${group.id}-${step.id}`}
              name={`smokeAction-${group.id}-${step.id}`}
              type="checkbox"
              checked={confirmedChecks[`${step.id}:action`] ?? false}
              onChange={(event) =>
                setCheckConfirmed(`${step.id}:action`, event.target.checked)
              }
              className="mt-0.5 size-4 accent-indigo-700"
            />
            I completed this action
          </label>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">
          {step.prompt}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {(onRunPrompt || onRunScenario) && (
            <button
              type="button"
              disabled={
                !hasMounted || !isReady || isRunning || activePromptId !== undefined
              }
              onClick={() => void runPrompt(step.id, step.prompt, stepNumber)}
              className="rounded-md bg-indigo-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {getRunButtonLabel(step, activePromptId === step.id)}
            </button>
          )}
          <button
            type="button"
            onClick={() => void copyPrompt(step.id, step.prompt)}
            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Copy prompt
          </button>
          {runResults[step.id] && (
            <span role="status" className="text-xs text-slate-600">
              {runResults[step.id]}
            </span>
          )}
        </div>
        {criterionResults[step.id] ? (
          <section aria-label="Automated scenario results" className="space-y-2">
            <h4 className="text-xs font-medium text-slate-600">Automated criteria</h4>
            <ul className="space-y-2">
              {criterionResults[step.id].map((result) => (
                <li
                  key={result.id}
                  className="rounded-md border border-slate-200 px-2 py-1.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-slate-800">{result.label}</span>
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 font-medium ${getResultStatusClassName(result.status)}`}
                    >
                      {result.status === "not-evaluated"
                        ? "Not evaluated"
                        : result.status}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">{result.evidence}</p>
                  {result.messageIds?.length ? (
                    <p className="mt-1 font-mono text-[10px] text-slate-500">
                      Evidence messages: {result.messageIds.join(", ")}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-slate-600">
            Manually confirm each observation
          </legend>
          {step.checks.map((check, checkIndex) => {
            const checkId = `${step.id}:check:${checkIndex}`;
            return (
              <label
                key={checkId}
                className={getConfirmationClassName(confirmedChecks[checkId] ?? false)}
              >
                <input
                  id={`smoke-check-${group.id}-${checkId}`}
                  name={`smokeCheck-${group.id}-${checkId}`}
                  type="checkbox"
                  checked={confirmedChecks[checkId] ?? false}
                  onChange={(event) => setCheckConfirmed(checkId, event.target.checked)}
                  className="mt-0.5 size-4 accent-indigo-700"
                />
                <span>{check}</span>
              </label>
            );
          })}
        </fieldset>
      </div>
    );
  }

  return (
    <section aria-labelledby={`smoke-${group.id}-title`} className="space-y-3">
      <div>
        <h3
          id={`smoke-${group.id}-title`}
          className="text-sm font-semibold text-slate-900"
        >
          {group.title}
        </h3>
        {showSetup && group.setup ? (
          <p className="mt-1 text-xs text-slate-600">{group.setup}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span role="status" className="text-xs font-medium text-slate-600">
          {confirmedCount} of {totalChecks} confirmed
        </span>
        <button
          type="button"
          disabled={confirmedCount === 0}
          onClick={() => setConfirmedChecks({})}
          title="Clear manual confirmations for this scenario"
          className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Reset checks
        </button>
      </div>
      <div
        aria-hidden="true"
        className="h-1.5 overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className="h-full rounded-full bg-emerald-500 transition-[width]"
          style={{
            width: `${totalChecks === 0 ? 0 : (confirmedCount / totalChecks) * 100}%`,
          }}
        />
      </div>
      <ol className="space-y-3">
        {group.steps.map((step, index) => (
          <li
            id={`smoke-step-${group.id}-${step.id}`}
            key={step.id}
            tabIndex={-1}
            className="rounded-lg border border-slate-200 bg-white p-3 focus-visible:outline-2 focus-visible:outline-indigo-600"
          >
            <p className="mb-2 text-xs font-medium text-slate-500">Step {index + 1}</p>
            {renderStepContent(step, index + 1)}
          </li>
        ))}
      </ol>
      {group.note ? (
        <p className="text-xs leading-5 text-slate-500">{group.note}</p>
      ) : null}
      <div className="sr-only" aria-live="polite">
        {copyStatus}
      </div>
    </section>
  );
}
