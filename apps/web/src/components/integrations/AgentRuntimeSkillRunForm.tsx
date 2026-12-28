import type { FormEvent } from "react";
import type {
  AgentRuntimeCapabilityState,
  DiscoveredAgentRuntimeSkill,
} from "@/lib/server/integrations/agentRuntime/contracts";

export interface RunConfirmations {
  devTarget: boolean;
  readOnlySkill: boolean;
  artifactWritesDisabled: boolean;
}

type ConfirmationKey = keyof RunConfirmations;

interface AgentRuntimeSkillRunFormProps {
  capabilities: AgentRuntimeCapabilityState;
  displayName: string;
  isBusy: boolean;
  sessionReady: boolean;
  skills: DiscoveredAgentRuntimeSkill[];
  selectedSkillId: string;
  skillInputs: Record<string, string>;
  prompt: string;
  runConfirmations: RunConfirmations;
  hasCompleteSkillInputs: boolean;
  hasPromptOrInputs: boolean;
  hasRunConfirmations: boolean;
  isSkillRunnable: boolean;
  runBlockReason: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onSelectSkill: (skillId: string) => void;
  onInputChange: (name: string, value: string) => void;
  onPromptChange: (value: string) => void;
  onSetAllConfirmations: (checked: boolean) => void;
  onConfirmationChange: (key: ConfirmationKey, checked: boolean) => void;
}

function getSkillAvailabilityClassName(availability: string) {
  if (availability === "available") return "bg-emerald-50 text-emerald-900";
  return "bg-amber-50 text-amber-950";
}

function getUnavailableSkillMessage(hasSkillDiscovery: boolean) {
  if (hasSkillDiscovery) {
    return "Connect and select an available skill to load its inputs.";
  }
  return "The configured runtime does not expose skill discovery.";
}

function getSkillAvailabilityMessage(
  skill: DiscoveredAgentRuntimeSkill,
  displayName: string,
) {
  if (skill.availability === "available") {
    return `${skill.label} is available on ${displayName}.`;
  }
  if (skill.availability === "missing") {
    return `${skill.label} is in the local profile but is not listed by the connected runtime.`;
  }
  return `${skill.label} is listed by the connected runtime, but its input schema is unsupported.`;
}

export function AgentRuntimeSkillRunForm({
  capabilities,
  displayName,
  isBusy,
  sessionReady,
  skills,
  selectedSkillId,
  skillInputs,
  prompt,
  runConfirmations,
  hasCompleteSkillInputs,
  hasPromptOrInputs,
  hasRunConfirmations,
  isSkillRunnable,
  runBlockReason,
  onSubmit,
  onSelectSkill,
  onInputChange,
  onPromptChange,
  onSetAllConfirmations,
  onConfirmationChange,
}: AgentRuntimeSkillRunFormProps) {
  const selectedSkill = skills.find((skill) => skill.skillId === selectedSkillId);

  return (
    <>
      {sessionReady && capabilities.skills && skills.length > 0 && (
        <div className="mt-5 grid gap-2">
          <label
            htmlFor="agent-runtime-skill"
            className="text-sm font-medium text-slate-800"
          >
            Configured skill
          </label>
          <select
            id="agent-runtime-skill"
            value={selectedSkillId}
            disabled={isBusy}
            onChange={(event) => onSelectSkill(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            {skills.map((skill) => (
              <option key={skill.skillId} value={skill.skillId}>
                {skill.label} · {skill.availability}
              </option>
            ))}
          </select>
          {selectedSkill && (
            <p
              className={`rounded-lg p-3 text-sm ${getSkillAvailabilityClassName(selectedSkill.availability)}`}
              role="status"
            >
              {getSkillAvailabilityMessage(selectedSkill, displayName)}
            </p>
          )}
        </div>
      )}

      {sessionReady && capabilities.skillRuns && (
        <form onSubmit={onSubmit} className="mt-6 grid gap-3">
          {selectedSkill?.availability === "available" && (
            <>
              {selectedSkill.inputVariables.map((variable) => (
                <label
                  key={variable.name}
                  htmlFor={`agent-runtime-input-${variable.name}`}
                  className="grid gap-1 text-sm font-medium text-slate-800"
                >
                  <span>
                    {variable.description || variable.name}
                    {variable.defaultValue === null ? " · required" : " · optional"}
                  </span>
                  <code className="text-xs font-normal text-slate-500">
                    {variable.name}
                  </code>
                  {variable.options.length > 0 ? (
                    <select
                      id={`agent-runtime-input-${variable.name}`}
                      value={skillInputs[variable.name] ?? ""}
                      onChange={(event) =>
                        onInputChange(variable.name, event.target.value)
                      }
                      required={variable.defaultValue === null}
                      disabled={isBusy}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      <option value="">Select an option</option>
                      {variable.options.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`agent-runtime-input-${variable.name}`}
                      type="text"
                      value={skillInputs[variable.name] ?? ""}
                      onChange={(event) =>
                        onInputChange(variable.name, event.target.value)
                      }
                      required={variable.defaultValue === null}
                      disabled={isBusy}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    />
                  )}
                </label>
              ))}
              <label
                htmlFor="agent-runtime-question"
                className="grid gap-1 text-sm font-medium text-slate-800"
              >
                {selectedSkill.inputVariables.length > 0
                  ? "Additional instructions (optional)"
                  : "Request"}
                <textarea
                  id="agent-runtime-question"
                  value={prompt}
                  onChange={(event) => onPromptChange(event.target.value)}
                  maxLength={3000}
                  rows={4}
                  placeholder={
                    selectedSkill.inputVariables.length > 0
                      ? "Add context, or leave blank to run with the skill inputs."
                      : "Enter a request for this skill."
                  }
                  required={selectedSkill.inputVariables.length === 0}
                  disabled={isBusy}
                  className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal leading-6 text-slate-900 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                />
              </label>
            </>
          )}
          {selectedSkill?.availability !== "available" && (
            <p className="text-sm text-slate-600">
              {getUnavailableSkillMessage(capabilities.skills)}
            </p>
          )}

          <fieldset
            disabled={!capabilities.skills || !isSkillRunnable || isBusy}
            className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
          >
            <legend className="px-1 text-sm font-semibold text-slate-800">
              Confirm before each run
            </legend>
            <label className="flex items-start gap-3 text-sm leading-5 text-slate-700">
              <input
                type="checkbox"
                checked={hasRunConfirmations}
                onChange={(event) => onSetAllConfirmations(event.target.checked)}
                className="mt-1 size-4 accent-indigo-700"
              />
              Check all confirmations
            </label>
            <label className="flex items-start gap-3 text-sm leading-5 text-slate-700">
              <input
                type="checkbox"
                checked={runConfirmations.devTarget}
                onChange={(event) =>
                  onConfirmationChange("devTarget", event.target.checked)
                }
                className="mt-1 size-4 accent-indigo-700"
              />
              I verified the displayed destination is the DEV runtime.
            </label>
            <label className="flex items-start gap-3 text-sm leading-5 text-slate-700">
              <input
                type="checkbox"
                checked={runConfirmations.readOnlySkill}
                onChange={(event) =>
                  onConfirmationChange("readOnlySkill", event.target.checked)
                }
                className="mt-1 size-4 accent-indigo-700"
              />
              I verified this skill uses read-only tools or synthetic data.
            </label>
            <label className="flex items-start gap-3 text-sm leading-5 text-slate-700">
              <input
                type="checkbox"
                checked={runConfirmations.artifactWritesDisabled}
                onChange={(event) =>
                  onConfirmationChange("artifactWritesDisabled", event.target.checked)
                }
                className="mt-1 size-4 accent-indigo-700"
              />
              I verified artifact publication is disabled on this runtime.
            </label>
          </fieldset>

          <p className="text-xs leading-5 text-slate-600" role="status">
            {runBlockReason}
          </p>
          <button
            type="submit"
            disabled={
              !isSkillRunnable ||
              !capabilities.skills ||
              isBusy ||
              !hasCompleteSkillInputs ||
              !hasPromptOrInputs ||
              !hasRunConfirmations
            }
            className="justify-self-start rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isBusy ? "Running…" : "Start DEV run"}
          </button>
        </form>
      )}

      {sessionReady && capabilities.skillRuns ? (
        <p className="mt-4 text-xs leading-5 text-slate-500">
          All three confirmations start unchecked and reset after each run, connection
          check, or page reload. The server checks them against the configured skill.
          The provider retains its DEV session history; this workbench keeps responses
          in page memory only.
        </p>
      ) : null}
    </>
  );
}
