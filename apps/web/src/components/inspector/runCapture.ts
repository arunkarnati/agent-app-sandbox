import type { Message } from "@ag-ui/client";
import {
  getA2UIActivityUpdates,
  getLatestA2UIActivityMessage,
  parseA2UIToolResult,
} from "@/lib/a2ui/a2uiMessages";
import {
  getA2UIProtocolForOperations,
  type A2UIProtocolVersion,
} from "@/lib/a2ui/a2uiProtocol";

export type A2UIRunSnapshot = {
  user_prompt?: string;
  protocol_version?: A2UIProtocolVersion;
  express_source?: string;
  a2ui_operations: Array<Record<string, unknown>>;
};

export function getLatestA2UIRun(messages: Message[]): A2UIRunSnapshot | undefined {
  // Direct A2UI tools return operations in their tool result without emitting an
  // activity. Prefer that explicit result when it is the latest surface output.
  let directResult: A2UIRunSnapshot | undefined;
  let directResultIndex = -1;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const result = parseA2UIToolResult(messages[index]);
    if (!Array.isArray(result?.a2ui_operations)) continue;

    const prompt = messages
      .slice(0, index)
      .reverse()
      .find(
        (message) => message.role === "user" && typeof message.content === "string",
      );
    const protocol = getA2UIProtocolForOperations(result.a2ui_operations);

    directResult = {
      user_prompt: typeof prompt?.content === "string" ? prompt.content : undefined,
      protocol_version: protocol?.version,
      express_source: result.express_source,
      a2ui_operations: result.a2ui_operations,
    };
    directResultIndex = index;
    break;
  }

  // Streaming Express/template tools emit surface activities as the sole
  // transport. Capture the latest activity and its tool metadata separately.
  const latestActivity = getLatestA2UIActivityMessage(messages);
  const latestUpdate = getA2UIActivityUpdates(messages).at(-1);
  if (
    !latestActivity ||
    !latestUpdate ||
    directResultIndex > messages.indexOf(latestActivity)
  ) {
    return directResult;
  }

  const activityIndex = messages.indexOf(latestActivity);
  const turnStartIndex =
    messages
      .slice(0, activityIndex)
      .findLastIndex((message) => message.role === "user") + 1;
  const nextTurnOffset = messages
    .slice(activityIndex + 1)
    .findIndex((message) => message.role === "user");
  const turnEndIndex =
    nextTurnOffset === -1 ? messages.length : activityIndex + 1 + nextTurnOffset;
  const turnMessages = messages.slice(turnStartIndex, turnEndIndex);
  const toolResult = turnMessages
    .toReversed()
    .map(parseA2UIToolResult)
    .find((result) => result !== undefined);
  const prompt = messages
    .slice(0, activityIndex)
    .toReversed()
    .find((message) => message.role === "user" && typeof message.content === "string");
  const protocol = getA2UIProtocolForOperations(latestUpdate.operations);

  return {
    user_prompt: typeof prompt?.content === "string" ? prompt.content : undefined,
    protocol_version: protocol?.version,
    express_source: toolResult?.express_source,
    a2ui_operations: latestUpdate.operations,
  };
}
