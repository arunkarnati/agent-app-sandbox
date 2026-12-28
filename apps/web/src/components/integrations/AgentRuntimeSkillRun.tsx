import { useState } from "react";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import {
  AgentRuntimeSkillRunForm,
  type RunConfirmations,
} from "@/components/integrations/AgentRuntimeSkillRunForm";
import { fetchJsonResponse, readJsonResponse } from "@/lib/client/readJsonResponse";
import { readServerSentEvents } from "@/lib/integrations/readServerSentEvents";
import type {
  AgentRuntimeCapabilityState,
  DiscoveredAgentRuntimeSkill,
} from "@/lib/server/integrations/agentRuntime/contracts";
import { createAgentRuntimeActivity } from "@/components/integrations/agentRuntimeWorkbenchSupport";
import type {
  AgentRuntimeEvent,
  SetAgentRuntimeActivity,
} from "@/components/integrations/agentRuntimeWorkbenchSupport";

interface AgentRuntimeSkillRunProps {
  capabilities: AgentRuntimeCapabilityState;
  confirmationResetKey: number;
  defaultSkillId: string;
  displayName: string;
  existingSessionId?: string;
  isBusy: boolean;
  sessionReady: boolean;
  setActivity: SetAgentRuntimeActivity;
  setCurrentSessionId: Dispatch<SetStateAction<string | undefined>>;
  setIsBusy: Dispatch<SetStateAction<boolean>>;
  skills: DiscoveredAgentRuntimeSkill[];
}

function getRunStatus(runFailed: boolean, runFinished: boolean) {
  if (runFailed) return "Run failed";
  if (runFinished) return "Run finished";
  return "Run stream ended before a terminal event";
}

interface SkillRunFormState {
  skills: DiscoveredAgentRuntimeSkill[];
  defaultSkillId: string;
  confirmationResetKey: number;
  selectedSkillId: string;
  skillInputs: Record<string, string>;
  prompt: string;
  runConfirmations: RunConfirmations;
}

const DEFAULT_RUN_CONFIRMATIONS: RunConfirmations = {
  devTarget: false,
  readOnlySkill: false,
  artifactWritesDisabled: false,
};

function getInitialInputs(
  skill: DiscoveredAgentRuntimeSkill | undefined,
): Record<string, string> {
  return Object.fromEntries(
    (skill?.inputVariables ?? []).map(({ name, defaultValue }) => [
      name,
      defaultValue ?? "",
    ]),
  );
}

function getRunBlockReason({
  sessionReady,
  capabilities,
  skills,
  selectedSkill,
  hasCompleteSkillInputs,
  hasPromptOrInputs,
  hasRunConfirmations,
  isBusy,
}: {
  sessionReady: boolean;
  capabilities: AgentRuntimeCapabilityState;
  skills: DiscoveredAgentRuntimeSkill[];
  selectedSkill?: DiscoveredAgentRuntimeSkill;
  hasCompleteSkillInputs: boolean;
  hasPromptOrInputs: boolean;
  hasRunConfirmations: boolean;
  isBusy: boolean;
}): string {
  if (!sessionReady) {
    return "Resolve the existing DEV session before running a skill.";
  }
  if (!capabilities.skillRuns) {
    return "The configured runtime does not support skill runs.";
  }
  if (!capabilities.skills) {
    return "The configured runtime does not expose skill discovery.";
  }
  if (skills.length === 0) {
    return "Check connection and skills to load the configured skill list.";
  }
  if (!selectedSkill) {
    return "Choose a configured skill.";
  }
  if (selectedSkill.availability === "missing") {
    return "This skill is in the local profile but is missing from the connected runtime catalog.";
  }
  if (selectedSkill.availability === "unsupported") {
    return "The runtime returned an input schema this workbench cannot render.";
  }
  if (!hasCompleteSkillInputs) {
    return "Fill in the required inputs for this skill.";
  }
  if (!hasPromptOrInputs) {
    return "Enter a request for this skill.";
  }
  if (!hasRunConfirmations) {
    return "Check all three confirmations to enable the run.";
  }
  if (isBusy) {
    return "The run is in progress.";
  }

  return "Ready to start a DEV run.";
}

export function AgentRuntimeSkillRun({
  capabilities,
  confirmationResetKey,
  defaultSkillId,
  displayName,
  existingSessionId,
  isBusy,
  sessionReady,
  setActivity,
  setCurrentSessionId,
  setIsBusy,
  skills,
}: AgentRuntimeSkillRunProps) {
  const [formState, setFormState] = useState<SkillRunFormState>(() => ({
    skills,
    defaultSkillId,
    confirmationResetKey,
    selectedSkillId: defaultSkillId,
    skillInputs: getInitialInputs(
      skills.find((skill) => skill.skillId === defaultSkillId),
    ),
    prompt: "",
    runConfirmations: DEFAULT_RUN_CONFIRMATIONS,
  }));
  const catalogChanged =
    formState.skills !== skills || formState.defaultSkillId !== defaultSkillId;
  const resetRequested = formState.confirmationResetKey !== confirmationResetKey;

  // Rebase local form state when discovery changes the catalog or connection resets safeguards
  if (catalogChanged || resetRequested) {
    let nextSelectedSkillId = "";
    const selectedSkillStillExists = skills.some(
      (skill) => skill.skillId === formState.selectedSkillId,
    );
    if (selectedSkillStillExists) {
      nextSelectedSkillId = formState.selectedSkillId;
    } else if (skills.some((skill) => skill.skillId === defaultSkillId)) {
      nextSelectedSkillId = defaultSkillId;
    }
    const selectedSkill = skills.find((skill) => skill.skillId === nextSelectedSkillId);

    setFormState({
      skills,
      defaultSkillId,
      confirmationResetKey,
      selectedSkillId: nextSelectedSkillId,
      skillInputs: catalogChanged
        ? getInitialInputs(selectedSkill)
        : formState.skillInputs,
      prompt: formState.prompt,
      runConfirmations: DEFAULT_RUN_CONFIRMATIONS,
    });
  }

  const { selectedSkillId, skillInputs, prompt, runConfirmations } = formState;
  const selectedSkill = skills.find((skill) => skill.skillId === selectedSkillId);

  const hasRunConfirmations =
    runConfirmations.devTarget &&
    runConfirmations.readOnlySkill &&
    runConfirmations.artifactWritesDisabled;
  const hasCompleteSkillInputs = Boolean(
    selectedSkill?.inputVariables.every(
      ({ name, defaultValue }) =>
        Boolean(skillInputs[name]?.trim()) || Boolean(defaultValue?.trim()),
    ),
  );
  const hasPromptOrInputs = Boolean(
    prompt.trim() || Object.values(skillInputs).some((value) => value.trim()),
  );
  const isSkillRunnable = selectedSkill?.availability === "available";
  const runBlockReason = getRunBlockReason({
    sessionReady,
    capabilities,
    skills,
    selectedSkill,
    hasCompleteSkillInputs,
    hasPromptOrInputs,
    hasRunConfirmations,
    isBusy,
  });

  async function handleRun(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!sessionReady) {
      setActivity((current) => ({
        ...current,
        error: "Resolve the existing DEV session before starting a run.",
      }));
      return;
    }

    if (
      !capabilities.skillRuns ||
      !selectedSkill ||
      selectedSkill.availability !== "available" ||
      !hasCompleteSkillInputs ||
      !hasPromptOrInputs ||
      !runConfirmations.devTarget ||
      !runConfirmations.readOnlySkill ||
      !runConfirmations.artifactWritesDisabled
    ) {
      setActivity((current) => ({
        ...current,
        error: "Confirm all three run safeguards before starting a DEV run.",
      }));
      return;
    }

    setIsBusy(true);
    setActivity(
      createAgentRuntimeActivity("Starting a DEV run in the existing session…"),
    );

    try {
      const { runId, sessionId } = await fetchJsonResponse<{
        runId: string;
        sessionId: string;
      }>(
        "/api/integrations/agent-runtime",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "skill-run",
            prompt,
            sessionId: existingSessionId,
            skillId: selectedSkill.skillId,
            inputs: skillInputs,
            confirmations: {
              devTargetConfirmed: true,
              readOnlySkillConfirmed: true,
              artifactWritesDisabledConfirmed: true,
              skillId: selectedSkill.skillId,
            },
          }),
        },
        "Could not start the DEV skill run.",
      );
      setCurrentSessionId(sessionId);

      if (!capabilities.events) {
        setActivity((current) => ({
          ...current,
          status: `Session ${sessionId.slice(0, 8)} · run accepted`,
        }));
        return;
      }

      setActivity((current) => ({
        ...current,
        status: `Session ${sessionId.slice(0, 8)} · run streaming`,
      }));
      const streamResponse = await fetch(
        `/api/integrations/agent-runtime/runs/${encodeURIComponent(runId)}/events`,
        { cache: "no-store" },
      );
      if (!streamResponse.ok) {
        await readJsonResponse(streamResponse, "Could not stream the DEV run events.");
      }
      if (!streamResponse.body)
        throw new Error("The runtime returned no event stream.");

      let finalOutput = "";
      let runFailed = false;
      let runFinished = false;

      await readServerSentEvents(streamResponse.body, (data) => {
        try {
          const runtimeEvent = JSON.parse(data) as AgentRuntimeEvent;
          if (runtimeEvent.final_output !== undefined) {
            finalOutput = runtimeEvent.final_output;
          } else if (runtimeEvent.delta) {
            finalOutput += runtimeEvent.delta;
          }

          if (
            runtimeEvent.event_type === "run_failed" ||
            runtimeEvent.status === "failed"
          ) {
            runFailed = true;
          }

          const isTerminalEvent =
            runtimeEvent.event_type === "run_completed" ||
            runtimeEvent.event_type === "run_failed" ||
            runtimeEvent.status === "completed" ||
            runtimeEvent.status === "failed" ||
            runtimeEvent.final_output !== undefined;

          if (isTerminalEvent) {
            runFinished = true;
          }

          setActivity((current) => ({
            ...current,
            ...(runtimeEvent.error ? { error: runtimeEvent.error } : {}),
            ...(isTerminalEvent ? { runResponse: runtimeEvent } : {}),
            output: finalOutput,
            events: [
              ...current.events,
              {
                name: runtimeEvent.event_type ?? "execution_event",
                payload: runtimeEvent,
              },
            ].slice(-100),
          }));

          return !isTerminalEvent;
        } catch {
          setActivity((current) => ({
            ...current,
            events: [
              ...current.events,
              { name: "execution_event", payload: { raw: data } },
            ].slice(-100),
          }));
        }
      });

      setActivity((current) => ({
        ...current,
        status: getRunStatus(runFailed, runFinished),
      }));
    } catch (cause) {
      setActivity((current) => ({
        ...current,
        status: "Run stopped",
        error: cause instanceof Error ? cause.message : "The agent runtime run failed.",
      }));
    } finally {
      setIsBusy(false);
      setFormState((current) => ({
        ...current,
        runConfirmations: DEFAULT_RUN_CONFIRMATIONS,
      }));
    }
  }

  if (!capabilities.skills && !capabilities.skillRuns) {
    return null;
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h3 className="text-lg font-semibold">Configured skill runs</h3>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Inspect the provider’s skill catalog and start an approved run in the existing
        session.
      </p>

      {!sessionReady ? (
        <p
          className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-950"
          role="status"
        >
          Resolve the existing DEV session before using skill runs.
        </p>
      ) : null}

      <AgentRuntimeSkillRunForm
        capabilities={capabilities}
        displayName={displayName}
        isBusy={isBusy}
        sessionReady={sessionReady}
        skills={skills}
        selectedSkillId={selectedSkillId}
        skillInputs={skillInputs}
        prompt={prompt}
        runConfirmations={runConfirmations}
        hasCompleteSkillInputs={hasCompleteSkillInputs}
        hasPromptOrInputs={hasPromptOrInputs}
        hasRunConfirmations={hasRunConfirmations}
        isSkillRunnable={isSkillRunnable}
        runBlockReason={runBlockReason}
        onSubmit={handleRun}
        onSelectSkill={(nextSkillId) => {
          setFormState((current) => ({
            ...current,
            selectedSkillId: nextSkillId,
            skillInputs: getInitialInputs(
              skills.find((skill) => skill.skillId === nextSkillId),
            ),
            prompt: "",
            runConfirmations: DEFAULT_RUN_CONFIRMATIONS,
          }));
          setActivity(createAgentRuntimeActivity("Skill selected"));
        }}
        onInputChange={(name, value) =>
          setFormState((current) => ({
            ...current,
            skillInputs: { ...current.skillInputs, [name]: value },
          }))
        }
        onPromptChange={(value) =>
          setFormState((current) => ({ ...current, prompt: value }))
        }
        onSetAllConfirmations={(checked) =>
          setFormState((current) => ({
            ...current,
            runConfirmations: {
              devTarget: checked,
              readOnlySkill: checked,
              artifactWritesDisabled: checked,
            },
          }))
        }
        onConfirmationChange={(key, checked) =>
          setFormState((current) => ({
            ...current,
            runConfirmations: { ...current.runConfirmations, [key]: checked },
          }))
        }
      />
    </article>
  );
}
