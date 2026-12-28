import type { JaegerModelOutput, JaegerModelOutputPart } from "./contracts";

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function getModelOutput(attributes: unknown): JaegerModelOutput | null {
  const values = new Map<string, string>();
  for (const value of Array.isArray(attributes) ? attributes : []) {
    const attribute = asRecord(value);
    const text = asRecord(attribute.value).stringValue;
    if (typeof attribute.key === "string" && typeof text === "string") {
      values.set(attribute.key, text);
    }
  }

  const rawOutput = values.get("gen_ai.output.messages");
  const model =
    values.get("gen_ai.response.model") ?? values.get("gen_ai.request.model");
  if (rawOutput === undefined && model === undefined) {
    return null;
  }

  const output: JaegerModelOutput = {
    model: model ?? "Model name unavailable",
    status: "not-recorded",
    parts: [],
  };
  if (rawOutput === undefined) return output;

  let messages: unknown;
  try {
    messages = JSON.parse(rawOutput);
  } catch {
    return { ...output, status: "unreadable" };
  }
  if (!Array.isArray(messages)) return { ...output, status: "unreadable" };

  for (const value of messages) {
    const message = asRecord(value);
    if (typeof message.role !== "string" || !Array.isArray(message.parts)) {
      return { ...output, status: "unreadable", parts: [] };
    }
    if (message.role !== "assistant") continue;

    for (const value of message.parts) {
      const part = asRecord(value);
      let result: JaegerModelOutputPart;
      if (part.type === "text" && typeof part.content === "string") {
        result = { type: "text", text: part.content };
        output.status = "captured";
      } else if (part.type === "tool_call" && typeof part.name === "string") {
        const hasArguments = Object.hasOwn(part, "arguments");
        let argumentsText: string | null = null;
        if (hasArguments) {
          argumentsText =
            typeof part.arguments === "string"
              ? part.arguments
              : JSON.stringify(part.arguments, null, 2);
        }
        result = {
          type: "tool-call",
          name: part.name,
          callId: typeof part.id === "string" ? part.id : "",
          arguments: argumentsText,
        };
        if (hasArguments) output.status = "captured";
      } else {
        continue;
      }
      output.parts.push(result);
    }
  }
  return output;
}
