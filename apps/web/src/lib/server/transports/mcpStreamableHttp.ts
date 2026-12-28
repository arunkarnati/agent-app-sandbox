import "server-only";

import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

export interface McpClientIdentity {
  name: string;
  version: string;
}

/** Connect to an MCP server and manage the Streamable HTTP session lifecycle. */
export async function withMcpStreamableHttpClient<T>(
  endpoint: URL,
  identity: McpClientIdentity,
  operation: (client: Client) => Promise<T>,
): Promise<T> {
  const client = new Client(identity, {
    versionNegotiation: { mode: "auto" },
  });
  const transport = new StreamableHTTPClientTransport(endpoint);

  try {
    await client.connect(transport);
    return await operation(client);
  } finally {
    try {
      await transport.terminateSession();
    } finally {
      await client.close();
    }
  }
}
