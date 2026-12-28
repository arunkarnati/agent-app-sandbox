import type { Message } from "@ag-ui/client";
import { z } from "zod";
import { getA2UIActivityUpdates } from "@/lib/a2ui/a2uiMessages";

type ToolCallCriterion = {
  id: string;
  label: string;
  source: "tool-call";
  toolName: string;
  expectedArguments?: Record<string, unknown>;
};

type ToolNotCalledCriterion = {
  id: string;
  label: string;
  source: "tool-not-called";
  toolName: string;
};

type SubagentTraceCriterion = {
  id: string;
  label: string;
  source: "subagent-trace";
  parentAgent: string;
  parentTool: string;
  childAgent: string;
  childTool: string;
  recordId: string;
};

type A2UICriterion = {
  id: string;
  label: string;
  source: "a2ui-surface";
};

type FinalResponseCriterion = {
  id: string;
  label: string;
  source: "final-response-contains";
  text: string;
};

export type AgentEvaluationCriterion =
  | ToolCallCriterion
  | ToolNotCalledCriterion
  | SubagentTraceCriterion
  | A2UICriterion
  | FinalResponseCriterion;

export type AgentEvaluationCase = {
  id: string;
  title: string;
  concept: string;
  prompt: string;
  humanReview: string;
  criteria: AgentEvaluationCriterion[];
};

export type AgentEvaluationCriterionResult = {
  id: string;
  label: string;
  status: "passed" | "failed";
  evidence: string;
  messageIds?: string[];
};

const subagentTraceSchema = z.object({
  flow_id: z.string(),
  parent_agent: z.string(),
  parent_tool: z.string(),
  child_agent: z.string(),
  steps: z.array(z.object({ action: z.string(), status: z.string() })),
  result: z.object({ record_id: z.string(), synthetic: z.boolean() }).nullable(),
});

export const AGENT_EVALUATION_CASES: readonly AgentEvaluationCase[] = [
  {
    id: "direct-tool-use",
    title: "Use a tool directly",
    concept:
      "A single-agent tool call retrieves a record. The prompt explicitly avoids skill loading and delegation.",
    prompt:
      "Use get_synthetic_sale_listing to retrieve LISTING-1 from sample-sale-listings-v1. Report its title and status, identify the data as synthetic, and do not delegate.",
    humanReview:
      "Check that the title and status match the synthetic record and that the response explains its source.",
    criteria: [
      {
        id: "listing-tool-arguments",
        label: "Called the listing tool with the requested record",
        source: "tool-call",
        toolName: "get_synthetic_sale_listing",
        expectedArguments: {
          artifact_id: "sample-sale-listings-v1",
          record_id: "LISTING-1",
        },
      },
      {
        id: "no-delegation",
        label: "Kept this lookup in the parent agent",
        source: "tool-not-called",
        toolName: "delegate_listing_research",
      },
      {
        id: "synthetic-response",
        label: "Final response identifies the data as synthetic",
        source: "final-response-contains",
        text: "synthetic",
      },
    ],
  },
  {
    id: "skill-backed-brief",
    title: "Load a skill before writing a brief",
    concept:
      "A skill is loaded as a tool during the run, then guides the agent’s other tool use.",
    prompt:
      "Use the listing-brief skill to write a concise, factual brief for LISTING-1 from sample-sale-listings-v1 and show it as an A2UI card.",
    humanReview:
      "Check that the brief is concise, factual, supported by the listing, and labeled synthetic.",
    criteria: [
      {
        id: "skill-loaded",
        label: "Loaded the allowlisted listing-brief skill",
        source: "tool-call",
        toolName: "load_agent_skill",
        expectedArguments: { skill_name: "listing-brief" },
      },
      {
        id: "listing-retrieved",
        label: "Retrieved LISTING-1 from the expected artifact",
        source: "tool-call",
        toolName: "get_synthetic_sale_listing",
        expectedArguments: {
          artifact_id: "sample-sale-listings-v1",
          record_id: "LISTING-1",
        },
      },
      {
        id: "surface-rendered",
        label: "Requested the summary surface",
        source: "tool-call",
        toolName: "render_summary_surface",
      },
      {
        id: "a2ui-emitted",
        label: "Emitted A2UI surface activity",
        source: "a2ui-surface",
      },
    ],
  },
  {
    id: "subagent-delegation",
    title: "Delegate research to a subagent",
    concept:
      "The parent chooses a delegation tool, the child performs research, and the parent uses the result.",
    prompt:
      "Use the listing research subagent to write a concise factual brief for LISTING-1 from sample-sale-listings-v1, then show it as an A2UI card.",
    humanReview:
      "Check that the parent uses the child result faithfully and that the card is readable.",
    criteria: [
      {
        id: "delegation-requested",
        label: "Parent called the delegation tool",
        source: "tool-call",
        toolName: "delegate_listing_research",
      },
      {
        id: "child-trace",
        label: "Trace shows the expected child lookup and synthetic result",
        source: "subagent-trace",
        parentAgent: "demo_agent",
        parentTool: "delegate_listing_research",
        childAgent: "listing_research_agent",
        childTool: "get_synthetic_sale_listing",
        recordId: "LISTING-1",
      },
      {
        id: "parent-rendered-result",
        label: "Parent requested a summary surface after delegation",
        source: "tool-call",
        toolName: "render_summary_surface",
      },
      {
        id: "a2ui-emitted",
        label: "Emitted A2UI surface activity",
        source: "a2ui-surface",
      },
    ],
  },
];

type ObservedToolCall = {
  messageId: string;
  name: string;
  arguments: Record<string, unknown>;
};

function getObservedToolCalls(messages: Message[]): ObservedToolCall[] {
  return messages.flatMap((message) => {
    if (message.role !== "assistant") return [];

    return (message.toolCalls ?? []).map((call) => ({
      messageId: message.id,
      name: call.function.name,
      arguments: parseArguments(call.function.arguments),
    }));
  });
}

function parseArguments(value: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(value);
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function evaluateAgentCase(
  evaluationCase: AgentEvaluationCase,
  messages: Message[],
): AgentEvaluationCriterionResult[] {
  const toolCalls = getObservedToolCalls(messages);

  return evaluationCase.criteria.map((criterion) => {
    if (criterion.source === "tool-call") {
      const matchingCalls = toolCalls.filter(
        (call) =>
          call.name === criterion.toolName &&
          Object.entries(criterion.expectedArguments ?? {}).every(
            ([key, value]) => call.arguments[key] === value,
          ),
      );
      const match = matchingCalls.at(-1);
      const observed = toolCalls
        .map((call) => `${call.name}(${JSON.stringify(call.arguments)})`)
        .join(", ");
      return {
        id: criterion.id,
        label: criterion.label,
        status: match ? "passed" : "failed",
        evidence: match
          ? `Observed ${match.name}(${JSON.stringify(match.arguments)}).`
          : `Expected ${criterion.toolName} with ${JSON.stringify(criterion.expectedArguments ?? {})}; observed ${observed || "no tool calls"}.`,
        messageIds: match ? [match.messageId] : undefined,
      };
    }

    if (criterion.source === "tool-not-called") {
      const calls = toolCalls.filter((call) => call.name === criterion.toolName);
      return {
        id: criterion.id,
        label: criterion.label,
        status: calls.length === 0 ? "passed" : "failed",
        evidence:
          calls.length === 0
            ? `${criterion.toolName} was not called.`
            : `${criterion.toolName} was called ${calls.length} time(s).`,
        messageIds: calls.map((call) => call.messageId),
      };
    }

    if (criterion.source === "subagent-trace") {
      const traceMessage = [...messages].reverse().find((message) => {
        if (message.role !== "activity" || message.activityType !== "subagent-trace") {
          return false;
        }
        return subagentTraceSchema.safeParse(message.content).success;
      });
      const trace =
        traceMessage && traceMessage.role === "activity"
          ? subagentTraceSchema.parse(traceMessage.content)
          : undefined;
      const childStep = trace?.steps.find(
        (step) => step.action === criterion.childTool && step.status === "completed",
      );
      const passed =
        trace?.parent_agent === criterion.parentAgent &&
        trace.parent_tool === criterion.parentTool &&
        trace.child_agent === criterion.childAgent &&
        childStep !== undefined &&
        trace.result?.record_id === criterion.recordId &&
        trace.result.synthetic;
      return {
        id: criterion.id,
        label: criterion.label,
        status: passed ? "passed" : "failed",
        evidence: trace
          ? `Trace ${trace.flow_id}: ${trace.parent_agent} → ${trace.parent_tool} → ${trace.child_agent}; ${childStep ? `${childStep.action} completed` : `missing completed ${criterion.childTool}`}; result ${trace.result?.record_id ?? "missing"}${trace.result?.synthetic ? " is synthetic" : " is not marked synthetic"}.`
          : "No valid subagent trace was emitted.",
        messageIds: traceMessage ? [traceMessage.id] : undefined,
      };
    }

    if (criterion.source === "a2ui-surface") {
      const updates = getA2UIActivityUpdates(messages);
      const latest = updates.at(-1);
      return {
        id: criterion.id,
        label: criterion.label,
        status: latest && latest.operations.length > 0 ? "passed" : "failed",
        evidence: latest
          ? `Activity ${latest.messageId} contained ${latest.operations.length} A2UI operation(s).`
          : "No A2UI surface activity was emitted.",
        messageIds: latest ? [latest.messageId] : undefined,
      };
    }

    const response = [...messages]
      .reverse()
      .find(
        (message) =>
          message.role === "assistant" && typeof message.content === "string",
      );
    const text =
      response?.role === "assistant" && typeof response.content === "string"
        ? response.content
        : "";
    const passed = text
      .toLocaleLowerCase()
      .includes(criterion.text.toLocaleLowerCase());
    return {
      id: criterion.id,
      label: criterion.label,
      status: passed ? "passed" : "failed",
      evidence: passed
        ? `Final response included “${criterion.text}”.`
        : `Final response did not include “${criterion.text}”.`,
      messageIds: response ? [response.id] : undefined,
    };
  });
}
