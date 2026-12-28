export type McpToolDefinition = {
  name: string;
  title?: string;
  description?: string;
  inputSchema: Record<string, unknown>;
};

export type McpServerInventory = {
  server?: { name?: string; version?: string };
  instructions?: string;
  tools: McpToolDefinition[];
};

export type McpToolCallResult = {
  isError?: boolean;
  content?: { type: string; text?: string; [key: string]: unknown }[];
  structuredContent?: unknown;
};

export type McpCallState = {
  toolName: string;
  durationMs: number;
  result: McpToolCallResult;
};
