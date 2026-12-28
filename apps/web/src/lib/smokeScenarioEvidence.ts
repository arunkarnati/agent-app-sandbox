import type { Message } from "@ag-ui/client";
import { z } from "zod";
import { getA2UIActivityUpdates } from "@/lib/a2ui/a2uiMessages";
import type { smokePromptGroups } from "@/lib/smokePrompts.mjs";

const subagentTraceSchema = z.object({
  flow_id: z.string(),
  parent_agent: z.string(),
  parent_tool: z.string(),
  child_agent: z.string(),
  steps: z.array(z.object({ action: z.string(), status: z.string() })),
  result: z.object({ record_id: z.string(), synthetic: z.boolean() }).nullable(),
});

type SmokePromptStep = Extract<
  (typeof smokePromptGroups)[number]["steps"][number],
  { kind: "prompt" }
>;

export type SmokeCriterionResult = {
  id: string;
  label: string;
  status: "passed" | "failed" | "not-evaluated";
  evidence: string;
  messageIds?: string[];
};

export function evaluateSmokeScenario(
  step: SmokePromptStep,
  messages: Message[],
): SmokeCriterionResult[] {
  return (step.criteria ?? []).map((criterion) => {
    if (criterion.source === "tool-calls") {
      const callsByMessage = messages.flatMap((message) => {
        if (message.role !== "assistant") return [];
        const names = (message.toolCalls ?? []).map((call) => call.function.name);
        return names.length > 0 ? [{ id: message.id, names }] : [];
      });
      const observedNames = new Set(callsByMessage.flatMap((entry) => entry.names));
      const missingNames = criterion.toolNames.filter(
        (name) => !observedNames.has(name),
      );
      const evidenceMessages = callsByMessage.filter((entry) =>
        entry.names.some((name) => criterion.toolNames.includes(name)),
      );

      return {
        id: criterion.id,
        label: criterion.label,
        status: missingNames.length === 0 ? "passed" : "failed",
        evidence:
          missingNames.length === 0
            ? `Observed tool calls: ${criterion.toolNames.join(", ")}.`
            : `Missing tool call(s): ${missingNames.join(", ")}.`,
        messageIds: evidenceMessages.map((entry) => entry.id),
      };
    }

    if (criterion.source === "subagent-trace") {
      const traceMessage = [...messages].reverse().find((message) => {
        if (message.role !== "activity" || message.activityType !== "subagent-trace") {
          return false;
        }
        return subagentTraceSchema.safeParse(message.content).success;
      });

      if (!traceMessage || traceMessage.role !== "activity") {
        return {
          id: criterion.id,
          label: criterion.label,
          status: "not-evaluated",
          evidence: "No valid subagent trace was emitted during this run.",
        };
      }

      const trace = subagentTraceSchema.parse(traceMessage.content);
      const lookup = trace.steps.find(
        (item) => item.action === "get_synthetic_sale_listing",
      );
      const passed =
        trace.parent_agent === "demo_agent" &&
        trace.parent_tool === "delegate_listing_research" &&
        trace.child_agent === "listing_research_agent" &&
        lookup?.status === "completed" &&
        trace.result?.record_id === "LISTING-1" &&
        trace.result.synthetic;

      return {
        id: criterion.id,
        label: criterion.label,
        status: passed ? "passed" : "failed",
        evidence: passed
          ? `Trace ${trace.flow_id}: ${lookup?.action} completed; result ${trace.result?.record_id} is marked synthetic.`
          : `Trace ${trace.flow_id} did not contain the expected completed lookup and synthetic LISTING-1 result.`,
        messageIds: [traceMessage.id],
      };
    }

    const updates = getA2UIActivityUpdates(messages);
    const latestUpdate = updates.at(-1);
    if (criterion.catalogId && criterion.surfaceId) {
      const matchingSurface = updates.find((update) =>
        update.operations.some((operation) => {
          const createSurface = operation.createSurface;
          if (
            operation.version !== "1.0" ||
            typeof createSurface !== "object" ||
            createSurface === null
          ) {
            return false;
          }

          return (
            "surfaceId" in createSurface &&
            createSurface.surfaceId === criterion.surfaceId &&
            "catalogId" in createSurface &&
            createSurface.catalogId === criterion.catalogId
          );
        }),
      );

      return {
        id: criterion.id,
        label: criterion.label,
        status: matchingSurface ? "passed" : "failed",
        evidence: matchingSurface
          ? `A2UI v1.0 createSurface matched catalog ${criterion.catalogId} and surface ${criterion.surfaceId}.`
          : `No A2UI v1.0 createSurface matched catalog ${criterion.catalogId} and surface ${criterion.surfaceId}.`,
        messageIds: matchingSurface ? [matchingSurface.messageId] : undefined,
      };
    }

    if (!latestUpdate) {
      return {
        id: criterion.id,
        label: criterion.label,
        status: "not-evaluated",
        evidence: "No A2UI surface activity was emitted during this run.",
      };
    }

    return {
      id: criterion.id,
      label: criterion.label,
      status: latestUpdate.operations.length > 0 ? "passed" : "failed",
      evidence: `A2UI activity ${latestUpdate.messageId} contained ${latestUpdate.operations.length} operation(s).`,
      messageIds: [latestUpdate.messageId],
    };
  });
}
