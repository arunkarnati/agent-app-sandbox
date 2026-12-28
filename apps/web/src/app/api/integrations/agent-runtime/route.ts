import { NextResponse } from "next/server";
import { z } from "zod";
import { IntegrationAdapterError } from "@/lib/server/integrations/connectionConfig";
import { integrationErrorResponse } from "@/lib/server/integrationErrorResponse";
import { isLocalDashboardRequest } from "@/lib/server/localDashboardRequest";
import {
  discoverConfiguredSkills,
  getAgentRuntimeBaseUrl,
  getAgentRuntimeCapabilities,
  getConfiguredAgentRuntime,
  findConfiguredAgentRuntimeSession,
  submitPromptResponse,
  startConfiguredSkillRun,
} from "@/lib/server/integrations/agentRuntime/workbench";

const promptResponseRequestSchema = z.object({
  mode: z.literal("prompt-response"),
  prompt: z.string().trim().min(1).max(3000),
});

const skillRunRequestSchema = z.object({
  mode: z.literal("skill-run"),
  prompt: z.string().trim().max(3000).default(""),
  sessionId: z.string().trim().min(1).max(200).optional(),
  skillId: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  inputs: z.record(z.string(), z.string()).default({}),
  confirmations: z.object({
    devTargetConfirmed: z.literal(true),
    readOnlySkillConfirmed: z.literal(true),
    artifactWritesDisabledConfirmed: z.literal(true),
    skillId: z.string().trim().min(1).max(200),
  }),
});

const runRequestSchema = z.discriminatedUnion("mode", [
  promptResponseRequestSchema,
  skillRunRequestSchema,
]);

function errorResponse(
  error: unknown,
  fallbackMessage: string,
  runtimeBaseUrl?: string,
): NextResponse {
  const target = runtimeBaseUrl ? { runtimeBaseUrl } : {};
  return integrationErrorResponse(error, fallbackMessage, target);
}

function getRejectedMessage(reason: unknown, fallback: string) {
  if (reason instanceof IntegrationAdapterError) return reason.message;
  return fallback;
}

export async function GET(request: Request): Promise<NextResponse> {
  if (!isLocalDashboardRequest(request)) {
    return NextResponse.json(
      { error: "The service workbench is available in local development only." },
      { status: 403 },
    );
  }

  let runtimeBaseUrl: string | undefined;
  try {
    runtimeBaseUrl = (await getAgentRuntimeBaseUrl()).origin;
  } catch (error) {
    return errorResponse(error, "Could not read the configured agent runtime URL.");
  }

  try {
    const [{ displayName }, capabilities] = await Promise.all([
      getConfiguredAgentRuntime(),
      getAgentRuntimeCapabilities(),
    ]);

    const [skillResult, sessionResult] = await Promise.allSettled([
      capabilities.skills
        ? discoverConfiguredSkills()
        : Promise.resolve({ defaultSkillId: "", skills: [] }),
      capabilities.sessionLookup
        ? findConfiguredAgentRuntimeSession()
        : Promise.resolve(undefined),
    ]);

    const skillCatalog =
      skillResult.status === "fulfilled"
        ? skillResult.value
        : { defaultSkillId: "", skills: [] };
    const sessionId =
      sessionResult.status === "fulfilled" ? sessionResult.value : undefined;

    return NextResponse.json({
      displayName,
      ...skillCatalog,
      capabilities,
      sessionId: sessionId ?? null,
      ...(skillResult.status === "rejected"
        ? {
            skillsError: getRejectedMessage(
              skillResult.reason,
              "Could not discover skills from the configured agent runtime.",
            ),
          }
        : {}),
      ...(sessionResult.status === "rejected"
        ? {
            sessionError: getRejectedMessage(
              sessionResult.reason,
              "Could not find the existing DEV session.",
            ),
          }
        : {}),
      runtimeBaseUrl,
    });
  } catch (error) {
    return errorResponse(
      error,
      "Could not connect to the configured agent runtime.",
      runtimeBaseUrl,
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isLocalDashboardRequest(request)) {
    return NextResponse.json(
      { error: "The service workbench is available in local development only." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const parsed = runRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Provide a valid prompt-response or skill-run request.",
      },
      { status: 400 },
    );
  }

  try {
    if (parsed.data.mode === "prompt-response") {
      const result = await submitPromptResponse({ prompt: parsed.data.prompt });
      return NextResponse.json(result);
    }

    const run = await startConfiguredSkillRun(parsed.data);
    return NextResponse.json(run);
  } catch (error) {
    return errorResponse(
      error,
      "Could not complete the request on the configured agent runtime.",
    );
  }
}
