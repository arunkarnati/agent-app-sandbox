import "server-only";

import { IntegrationAdapterError } from "@/lib/server/integrations/connectionConfig";
import type {
  AgentRuntimeInputVariable,
  AgentRuntimeRunInput,
  DiscoveredAgentRuntimeSkill,
} from "@/lib/server/integrations/agentRuntime/contracts";
import { createServerSentEventParser } from "@/lib/integrations/serverSentEventParser";
import { readAgentRuntimeProfile } from "@/lib/server/integrations/agentRuntime/providers/runtime-a/profile";
import { agentRuntimeFetch } from "@/lib/server/integrations/agentRuntime/providers/runtime-a/transport";

const MAX_EVENT_LENGTH = 256_000;
const WORKBENCH_SESSION_METADATA = { source: "service-workbench" };
const SESSION_LIST_PAGE_SIZE = 100;

async function getProfile() {
  const profile = await readAgentRuntimeProfile();
  if (!profile) {
    throw new IntegrationAdapterError(
      "Create a valid ignored provider profile at apps/web/.local/service-workbench/agent-runtime/providers/runtime-a/skill-profile.json.",
      503,
    );
  }

  return profile;
}

async function getRuntimeSkillCatalog(): Promise<unknown[]> {
  const response = await agentRuntimeFetch("/skills");
  if (!response.ok) {
    throw new IntegrationAdapterError(
      `The agent runtime returned HTTP ${response.status} while listing skills.`,
      response.status,
    );
  }

  const catalog: unknown = await response.json();
  if (!Array.isArray(catalog)) {
    throw new IntegrationAdapterError(
      "The agent runtime returned an invalid skill catalog.",
      502,
    );
  }

  return catalog;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readInputVariables(value: unknown): AgentRuntimeInputVariable[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const variables: AgentRuntimeInputVariable[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.name !== "string") {
      return undefined;
    }

    const name = item.name;
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
      return undefined;
    }

    const description = typeof item.description === "string" ? item.description : "";
    const rawDefaultValue = item.default_value;
    let defaultValue: string | null | undefined;
    if (
      typeof rawDefaultValue === "string" ||
      typeof rawDefaultValue === "number" ||
      typeof rawDefaultValue === "boolean"
    ) {
      defaultValue = String(rawDefaultValue);
    } else if (rawDefaultValue == null) {
      defaultValue = null;
    }
    const rawOptions = item.options;
    if (
      defaultValue === undefined ||
      (rawOptions !== undefined &&
        (!Array.isArray(rawOptions) ||
          !rawOptions.every((option) => typeof option === "string")))
    ) {
      return undefined;
    }

    variables.push({
      name,
      description,
      defaultValue,
      options: (rawOptions as string[] | undefined) ?? [],
    });
  }

  return variables;
}

function getConfiguredSkillFromCatalog(
  catalog: unknown[],
  skillId: string,
): { inputVariables: AgentRuntimeInputVariable[] } | undefined {
  const runtimeSkill = catalog.find((item) => isRecord(item) && item.id === skillId);
  if (!runtimeSkill || !isRecord(runtimeSkill)) {
    return undefined;
  }

  const inputVariables = readInputVariables(runtimeSkill.input_variables);
  if (!inputVariables) {
    throw new IntegrationAdapterError(
      "The selected skill has an input schema this workbench cannot render safely.",
      422,
    );
  }

  return { inputVariables };
}

export async function discoverConfiguredSkills(): Promise<{
  defaultSkillId: string;
  skills: DiscoveredAgentRuntimeSkill[];
}> {
  const profile = await getProfile();
  const catalog = await getRuntimeSkillCatalog();
  const skills = profile.skills.map(({ skillId, label }) => {
    const runtimeSkill = catalog.find((item) => isRecord(item) && item.id === skillId);
    if (!runtimeSkill || !isRecord(runtimeSkill)) {
      return { skillId, label, availability: "missing" as const, inputVariables: [] };
    }

    const inputVariables = readInputVariables(runtimeSkill.input_variables);
    if (!inputVariables) {
      return {
        skillId,
        label,
        availability: "unsupported" as const,
        inputVariables: [],
      };
    }

    return { skillId, label, availability: "available" as const, inputVariables };
  });

  return {
    defaultSkillId: profile.defaultSkillId,
    skills,
  };
}

function hasWorkbenchSessionMetadata(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value) || !isRecord(value._session_context)) {
    return false;
  }

  const context = value._session_context;
  const metadata = context.metadata;

  return (
    typeof context.client_id === "string" &&
    context.client_id.length > 0 &&
    isRecord(metadata) &&
    Object.keys(metadata).length === 1 &&
    metadata.source === WORKBENCH_SESSION_METADATA.source
  );
}

export async function findExistingWorkbenchSession(): Promise<string> {
  const matchingSessionIds: string[] = [];
  let totalCount = 0;
  let page = 1;

  do {
    const query = new URLSearchParams({
      query: WORKBENCH_SESSION_METADATA.source,
      state: "active",
      page: String(page),
      page_size: String(SESSION_LIST_PAGE_SIZE),
    });
    const response = await agentRuntimeFetch(`/sessions?${query.toString()}`);
    if (!response.ok) {
      throw new IntegrationAdapterError(
        `The agent runtime could not look up the existing DEV session (HTTP ${response.status}).`,
        response.status,
      );
    }

    const result: unknown = await response.json();
    if (
      !isRecord(result) ||
      !Array.isArray(result.items) ||
      typeof result.total_count !== "number"
    ) {
      throw new IntegrationAdapterError(
        "The agent runtime returned an invalid session list.",
        502,
      );
    }

    totalCount = result.total_count;
    for (const item of result.items) {
      if (
        isRecord(item) &&
        item.state === "active" &&
        typeof item.session_id === "string" &&
        hasWorkbenchSessionMetadata(item.metadata)
      ) {
        matchingSessionIds.push(item.session_id);
      }
    }

    page += 1;
  } while ((page - 1) * SESSION_LIST_PAGE_SIZE < totalCount);

  if (matchingSessionIds.length === 0) {
    throw new IntegrationAdapterError(
      "No existing DEV session was found for this workbench. No session was created.",
      404,
    );
  }

  if (matchingSessionIds.length > 1) {
    throw new IntegrationAdapterError(
      "Multiple active DEV sessions match this workbench. No session was selected.",
      409,
    );
  }

  return matchingSessionIds[0];
}

export async function startConfiguredSkillRun({
  prompt,
  existingSessionId,
  skillId,
  inputs,
  confirmations,
}: AgentRuntimeRunInput): Promise<{ sessionId: string; runId: string }> {
  const profile = await getProfile();
  const selectedSkill = profile.skills.find((option) => option.skillId === skillId);
  if (!selectedSkill) {
    throw new IntegrationAdapterError(
      "Select a skill from the locally configured profile.",
      400,
    );
  }

  if (
    !confirmations ||
    confirmations.devTargetConfirmed !== true ||
    confirmations.readOnlySkillConfirmed !== true ||
    confirmations.artifactWritesDisabledConfirmed !== true ||
    confirmations.skillId !== skillId
  ) {
    throw new IntegrationAdapterError(
      "Confirm the DEV destination, read-only skill, and disabled artifact publication for the selected skill before starting a run.",
      403,
    );
  }

  const catalog = await getRuntimeSkillCatalog();
  const runtimeSkill = getConfiguredSkillFromCatalog(catalog, skillId);
  if (!runtimeSkill) {
    throw new IntegrationAdapterError(
      "The selected skill is not available in the connected DEV runtime; no session was created.",
      409,
    );
  }

  const expectedInputNames = new Set(
    runtimeSkill.inputVariables.map(({ name }) => name),
  );
  const unexpectedInput = Object.keys(inputs).find(
    (name) => !expectedInputNames.has(name),
  );
  if (unexpectedInput) {
    throw new IntegrationAdapterError(
      "The selected skill inputs changed. Refresh the skill list and try again.",
      400,
    );
  }

  const skillVariableValues: Record<string, string> = {};
  for (const variable of runtimeSkill.inputVariables) {
    const submittedValue = inputs[variable.name]?.trim();
    const value = submittedValue || variable.defaultValue || "";
    if (!value) {
      throw new IntegrationAdapterError(
        `Provide a value for ${variable.description || variable.name}.`,
        400,
      );
    }
    if (variable.options.length > 0 && !variable.options.includes(value)) {
      throw new IntegrationAdapterError(
        `Choose a valid option for ${variable.description || variable.name}.`,
        400,
      );
    }
    skillVariableValues[variable.name] = value;
  }

  const runPrompt =
    prompt.trim() ||
    Object.entries(skillVariableValues)
      .map(([name, value]) => `${name}: ${value}`)
      .join("\n");
  if (!runPrompt) {
    throw new IntegrationAdapterError(
      "Enter a prompt or provide the required skill inputs before starting a run.",
      400,
    );
  }

  let sessionId = existingSessionId;

  if (!sessionId) {
    throw new IntegrationAdapterError(
      "Resolve the existing DEV session before starting a run. No session was created.",
      409,
    );
  }

  const runResponse = await agentRuntimeFetch("/runs", {
    method: "POST",
    body: JSON.stringify({
      prompt: runPrompt,
      session_id: sessionId,
      selected_skill_id: skillId,
      skill_variable_values: skillVariableValues,
    }),
  });
  if (!runResponse.ok) {
    throw new IntegrationAdapterError(
      `The agent runtime could not start the DEV run (HTTP ${runResponse.status}).`,
      runResponse.status,
    );
  }

  const run: unknown = await runResponse.json();
  if (
    !run ||
    typeof run !== "object" ||
    !("run_id" in run) ||
    typeof run.run_id !== "string"
  ) {
    throw new IntegrationAdapterError(
      "The agent runtime returned an invalid run response.",
      502,
    );
  }

  return { sessionId, runId: run.run_id };
}

export async function streamConfiguredRunEvents(runId: string): Promise<Response> {
  const response = await agentRuntimeFetch(
    `/runs/${encodeURIComponent(runId)}/events`,
    { headers: { Accept: "text/event-stream" } },
  );
  if (!response.ok || !response.body) {
    throw new IntegrationAdapterError(
      `The agent runtime could not stream this run (HTTP ${response.status}).`,
      response.status || 502,
    );
  }

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const parser = createServerSentEventParser();

  function forwardFrame(
    frame: { raw: string; data?: string },
    controller: TransformStreamDefaultController<Uint8Array>,
  ): boolean {
    if (frame.raw.length > MAX_EVENT_LENGTH) {
      controller.enqueue(
        encoder.encode(
          `event: execution_event\ndata: ${JSON.stringify({ event_type: "run_failed", error: "Agent runtime event exceeded the workbench size limit." })}\n\n`,
        ),
      );
      controller.terminate();
      return false;
    }

    if (frame.data === undefined) {
      return true;
    }

    try {
      const event: unknown = JSON.parse(frame.data);
      if (!event || typeof event !== "object") {
        return true;
      }

      const source = event as Record<string, unknown>;
      const safeEvent: Record<string, string> = {};
      for (const key of [
        "event_type",
        "timestamp",
        "delta",
        "text",
        "message",
        "result_preview",
        "tool_name",
        "agent_name",
        "selected_skill_id",
        "final_output",
        "status",
        "error",
      ]) {
        if (typeof source[key] === "string") {
          safeEvent[key] = source[key];
        }
      }
      controller.enqueue(
        encoder.encode(
          `event: execution_event\ndata: ${JSON.stringify(safeEvent)}\n\n`,
        ),
      );
    } catch {
      return true;
    }
    return true;
  }

  const filteredStream = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        const frames = parser.push(decoder.decode(chunk, { stream: true }));
        for (const frame of frames) {
          if (!forwardFrame(frame, controller)) {
            return;
          }
        }
      },
      flush(controller) {
        const frames = [...parser.push(decoder.decode()), ...parser.flush()];
        for (const frame of frames) {
          if (!forwardFrame(frame, controller)) {
            return;
          }
        }
      },
    }),
  );

  return new Response(filteredStream, {
    status: response.status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}
