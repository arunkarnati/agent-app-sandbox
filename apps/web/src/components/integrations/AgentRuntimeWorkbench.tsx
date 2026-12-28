"use client";

import { useState } from "react";
import Link from "next/link";
import { AgentRuntimePromptResponse } from "@/components/integrations/AgentRuntimePromptResponse";
import { AgentRuntimeSkillRun } from "@/components/integrations/AgentRuntimeSkillRun";
import { WorkbenchCapability } from "@/components/integrations/WorkbenchCapability";
import { createAgentRuntimeActivity } from "@/components/integrations/agentRuntimeWorkbenchSupport";
import { getApiErrorMessage } from "@/lib/client/readJsonResponse";
import type { AgentRuntimeActivity } from "@/components/integrations/agentRuntimeWorkbenchSupport";
import type {
  AgentRuntimeCapabilityState,
  DiscoveredAgentRuntimeSkill,
} from "@/lib/server/integrations/agentRuntime/contracts";

function getInitialActivityMessage(
  hasSessionLookup: boolean,
  sessionId: string | undefined,
) {
  if (!hasSessionLookup) return "Check connection to inspect capabilities";
  if (sessionId) return "Existing DEV session found";
  return "Existing DEV session unavailable";
}

export function AgentRuntimeWorkbench({
  runtimeBaseUrl: initialRuntimeBaseUrl = "",
  initialCapabilities,
  initialSessionError = "",
  initialSessionId,
}: {
  runtimeBaseUrl?: string;
  initialCapabilities: AgentRuntimeCapabilityState;
  initialSessionError?: string;
  initialSessionId?: string;
}) {
  const [displayName, setDisplayName] = useState("Agent runtime");
  const [runtimeBaseUrl, setRuntimeBaseUrl] = useState(initialRuntimeBaseUrl);
  const [skills, setSkills] = useState<DiscoveredAgentRuntimeSkill[]>([]);
  const [defaultSkillId, setDefaultSkillId] = useState("");
  const [capabilities, setCapabilities] = useState(initialCapabilities);
  const [currentSessionId, setCurrentSessionId] = useState(initialSessionId);
  const [confirmationResetKey, setConfirmationResetKey] = useState(0);
  const [activity, setActivity] = useState<AgentRuntimeActivity>(() =>
    createAgentRuntimeActivity(
      getInitialActivityMessage(initialCapabilities.sessionLookup, initialSessionId),
      initialSessionError,
    ),
  );
  const [isBusy, setIsBusy] = useState(false);
  const requiresSessionLookup =
    initialCapabilities.sessionLookup || capabilities.sessionLookup;
  const sessionReady = !requiresSessionLookup || Boolean(currentSessionId);

  async function loadCapabilities(): Promise<void> {
    try {
      const response = await fetch("/api/integrations/agent-runtime", {
        cache: "no-store",
      });
      const payload: unknown = await response.json().catch(() => null);
      if (
        payload &&
        typeof payload === "object" &&
        "runtimeBaseUrl" in payload &&
        typeof payload.runtimeBaseUrl === "string"
      ) {
        setRuntimeBaseUrl(payload.runtimeBaseUrl);
      }
      if (!response.ok) {
        throw new Error(
          getApiErrorMessage(
            payload,
            `Could not connect to the configured agent runtime (HTTP ${response.status}).`,
          ),
        );
      }
      if (!payload || typeof payload !== "object") {
        throw new Error("The configured agent runtime returned an invalid response.");
      }
      const result = payload as {
        displayName?: string;
        defaultSkillId?: string;
        skills?: DiscoveredAgentRuntimeSkill[];
        capabilities?: AgentRuntimeCapabilityState;
        sessionId?: string | null;
        skillsError?: string;
        sessionError?: string;
      };
      const nextCapabilities = result.capabilities ?? {
        promptResponse: false,
        skills: Boolean(result.skills),
        skillRuns: false,
        events: false,
        sessionLookup: initialCapabilities.sessionLookup,
      };
      const discoveredSkills = result.skills ?? [];
      const nextDisplayName = result.displayName ?? "Agent runtime";
      const availableCount = discoveredSkills.filter(
        (skill) => skill.availability === "available",
      ).length;

      setDisplayName(nextDisplayName);
      setCapabilities(nextCapabilities);
      setSkills(discoveredSkills);
      setDefaultSkillId(result.defaultSkillId ?? "");
      setCurrentSessionId(result.sessionId ?? undefined);
      setActivity((current) => ({
        ...current,
        status: nextCapabilities.skills
          ? `Connected to ${nextDisplayName}; ${availableCount} of ${discoveredSkills.length} configured skills available`
          : `Connected to ${nextDisplayName}; skill discovery is not supported`,
        error: [result.skillsError, result.sessionError].filter(Boolean).join(" "),
      }));
    } catch (cause) {
      let errorMessage = "Could not connect to the configured agent runtime.";
      if (cause instanceof TypeError) {
        errorMessage =
          "Could not reach the configured agent runtime. Check its URL and availability.";
      } else if (cause instanceof Error) {
        errorMessage = cause.message;
      }
      setSkills([]);
      setDefaultSkillId("");
      setCapabilities({
        promptResponse: false,
        skills: false,
        skillRuns: false,
        events: false,
        sessionLookup: initialCapabilities.sessionLookup,
      });
      setCurrentSessionId(undefined);
      setActivity((current) => ({
        ...current,
        status: "Not connected",
        error: errorMessage,
      }));
    }
  }

  function checkConnection(): void {
    setConfirmationResetKey((current) => current + 1);
    setActivity((current) => ({
      ...current,
      status: requiresSessionLookup
        ? "Looking up the existing DEV session…"
        : "Connecting to configured runtime…",
      error: "",
    }));
    void loadCapabilities();
  }

  return (
    <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div className="grid content-start gap-6">
        <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                {displayName}
                {capabilities.skillRuns ? " · DEV" : ""}
              </p>
              <h2 className="mt-2 text-xl font-semibold">Agent runtime workbench</h2>
            </div>
            <span
              className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
              role="status"
            >
              {activity.status}
            </span>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Connect to the configured agent and use only the interaction capabilities it
            exposes.
          </p>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Requires a reachable external runtime and its local connection profile;
            start that runtime independently, then check the connection here. The
            sandbox Agent API, MCP, and Jaeger are not required. See the{" "}
            <Link
              href="/docs/integrations/agent-runtime.md"
              className="font-medium text-indigo-700 underline"
            >
              runtime setup guide
            </Link>
            .
          </p>
          <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            <p className="font-semibold">Configured runtime destination</p>
            <p className="mt-1 break-all font-mono text-xs">
              {runtimeBaseUrl || "Configure INTEGRATION_AGENT_RUNTIME_BASE_URL"}
            </p>
            <p className="mt-2">
              {capabilities.skillRuns
                ? "Confirm this is the DEV host before enabling runs. The workbench displays the configured URL but cannot determine its environment."
                : "Prompt-response providers must use read-only upstream operations."}
            </p>
          </div>
          <button
            type="button"
            onClick={checkConnection}
            disabled={isBusy}
            className="mt-5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {requiresSessionLookup && !sessionReady
              ? "Retry existing session lookup"
              : "Check connection"}
          </button>
          {activity.error ? (
            <p
              className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-900"
              role="alert"
            >
              {activity.error}
            </p>
          ) : null}
          {!capabilities.promptResponse &&
          !capabilities.skills &&
          !capabilities.skillRuns ? (
            <p className="mt-5 text-sm text-slate-600">
              This provider does not expose a supported interaction capability.
            </p>
          ) : null}
        </article>

        {capabilities.promptResponse ? (
          <AgentRuntimePromptResponse
            isBusy={isBusy}
            setIsBusy={setIsBusy}
            setActivity={setActivity}
          />
        ) : null}

        {capabilities.skills || capabilities.skillRuns ? (
          <AgentRuntimeSkillRun
            capabilities={capabilities}
            confirmationResetKey={confirmationResetKey}
            defaultSkillId={defaultSkillId}
            displayName={displayName}
            existingSessionId={currentSessionId}
            isBusy={isBusy}
            sessionReady={sessionReady}
            setActivity={setActivity}
            setCurrentSessionId={setCurrentSessionId}
            setIsBusy={setIsBusy}
            skills={skills}
          />
        ) : null}
      </div>

      <WorkbenchCapability
        id="run-inspector"
        props={{
          events: activity.events,
          runResponse: activity.runResponse,
          output: activity.output,
        }}
      />
    </section>
  );
}
