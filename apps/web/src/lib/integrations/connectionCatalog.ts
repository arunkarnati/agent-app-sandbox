export const CONNECTION_TRANSPORTS = {
  http: {
    label: "HTTP",
    description: "Request and response transport using the Fetch API.",
  },
  sse: {
    label: "Server-Sent Events",
    description: "One-way event streaming over an HTTP response.",
  },
  mcpStreamableHttp: {
    label: "MCP Streamable HTTP",
    description: "MCP client transport for remote servers over HTTP.",
  },
} as const;

export type ConnectionTransportId = keyof typeof CONNECTION_TRANSPORTS;

export const CONNECTION_PROTOCOLS = {
  agUi: {
    label: "AG-UI",
    description: "Agent-to-UI event protocol, commonly streamed over HTTP SSE.",
  },
  mcp: {
    label: "MCP",
    description: "Model Context Protocol for tools, resources, and prompts.",
  },
} as const;

export type ConnectionProtocolId = keyof typeof CONNECTION_PROTOCOLS;
