import type { Message } from "@ag-ui/client";

export type A2UIOperation = Record<string, unknown>;
export type A2UIActivityOperationBatch = A2UIOperation[];
export type A2UIActivityUpdate = {
  messageId: string;
  operations: A2UIActivityOperationBatch;
};

export type A2UIToolResult = {
  a2ui_operations?: A2UIOperation[];
  express_source?: string;
  template_cache?: Record<string, unknown>;
};
export type A2UIExpressSourceType = "authored" | "generated";
export type A2UIExpressSourceResult = {
  sourceId: string;
  expressSource: string;
  sourceType: A2UIExpressSourceType;
  templateId?: string;
};

export type A2UISurfaceSource = "activity" | "tool";

export function parseA2UIToolResult(message: Message): A2UIToolResult | undefined {
  if (message.role !== "tool" || typeof message.content !== "string") return;

  try {
    const result: unknown = JSON.parse(message.content);
    if (
      typeof result === "object" &&
      result !== null &&
      (("a2ui_operations" in result && Array.isArray(result.a2ui_operations)) ||
        ("express_source" in result && typeof result.express_source === "string") ||
        ("template_cache" in result && typeof result.template_cache === "object"))
    ) {
      return result as A2UIToolResult;
    }
  } catch {
    // Ignore tool results that are not JSON.
  }

  return undefined;
}

export function getLatestA2UIToolResult(
  messages: Message[],
): A2UIToolResult | undefined {
  for (const message of [...messages].reverse()) {
    const result = parseA2UIToolResult(message);
    if (result) return result;
  }

  return undefined;
}

export function getExpressSourceResults(
  messages: Message[],
): A2UIExpressSourceResult[] {
  return messages.flatMap((message) => {
    const result = parseA2UIToolResult(message);
    if (!result?.express_source) return [];

    const templateCache = result.template_cache;
    const sourceType =
      templateCache?.source_type === "authored" ? "authored" : "generated";
    const templateId = templateCache?.template_id;

    return [
      {
        sourceId: message.id,
        expressSource: result.express_source,
        sourceType,
        templateId: typeof templateId === "string" ? templateId : undefined,
      },
    ];
  });
}

function parseA2UIActivityOperations(
  message: Message,
): A2UIActivityOperationBatch | undefined {
  // This protocol discriminator is emitted by the Python backend.
  if (message.role !== "activity" || message.activityType !== "a2ui-surface") {
    return;
  }

  const content: unknown = message.content;
  if (
    typeof content === "object" &&
    content !== null &&
    "a2ui_operations" in content &&
    Array.isArray(content.a2ui_operations)
  ) {
    return content.a2ui_operations;
  }

  return undefined;
}

export function getLatestA2UIActivityMessage(messages: Message[]): Message | undefined {
  return [...messages]
    .reverse()
    .find((message) => parseA2UIActivityOperations(message));
}

export function getA2UIActivityUpdates(messages: Message[]): A2UIActivityUpdate[] {
  return messages.flatMap((message) => {
    const operations = parseA2UIActivityOperations(message);

    return operations ? [{ messageId: message.id, operations }] : [];
  });
}

export function getA2UIActivityOperationBatches(
  messages: Message[],
): A2UIActivityOperationBatch[] {
  return getA2UIActivityUpdates(messages).map(({ operations }) => operations);
}

export function getLatestA2UISurfaceOperations(
  messages: Message[],
): A2UIOperation[] | undefined {
  for (const message of [...messages].reverse()) {
    const activity = parseA2UIActivityOperations(message);
    if (activity) return activity;

    const toolResult = parseA2UIToolResult(message);
    if (isDirectA2UIToolResult(toolResult)) {
      return toolResult.a2ui_operations;
    }
  }

  return undefined;
}

export function getLatestA2UISurfaceSource(
  messages: Message[],
): A2UISurfaceSource | undefined {
  for (const message of [...messages].reverse()) {
    if (parseA2UIActivityOperations(message)) return "activity";

    const toolResult = parseA2UIToolResult(message);
    if (isDirectA2UIToolResult(toolResult)) {
      return "tool";
    }
  }

  return undefined;
}

function isDirectA2UIToolResult(
  result: A2UIToolResult | undefined,
): result is A2UIToolResult & {
  a2ui_operations: A2UIOperation[];
} {
  return (
    result !== undefined &&
    typeof result.express_source !== "string" &&
    Array.isArray(result.a2ui_operations)
  );
}
