export interface ServiceLaunchConfiguration {
  directory: string;
  command: string;
  args: readonly string[];
  lifetime: "persistent" | "session";
  environment?: () => NodeJS.ProcessEnv;
}

export const SERVICE_LAUNCH_CONFIG: Readonly<
  Record<string, ServiceLaunchConfiguration | undefined>
> = {
  "agent-api": {
    lifetime: "persistent",
    directory: "services/agent-api",
    command: "./run-service.sh",
    args: [],
  },
  "agent-tools-mcp": {
    lifetime: "persistent",
    directory: "services/agent-tools-mcp",
    command: "./run-service.sh",
    args: [],
  },
  "mcp-inspector": {
    lifetime: "session",
    environment: inspectorEnvironment,
    directory: ".",
    command: "npx",
    args: [
      "--yes",
      "@modelcontextprotocol/inspector@2.10.1",
      "--server-url",
      "http://127.0.0.1:8000/mcp",
      "--transport",
      "http",
    ],
  },
  jaeger: {
    lifetime: "persistent",
    directory: ".",
    command: process.env.JAEGER_BINARY?.trim() || "jaeger",
    args: [
      "--set=receivers.otlp.protocols.grpc.endpoint=127.0.0.1:4317",
      "--set=receivers.otlp.protocols.http.endpoint=127.0.0.1:4318",
      "--set=extensions.jaeger_query.http.endpoint=127.0.0.1:16686",
    ],
  },
};

function inspectorEnvironment(): NodeJS.ProcessEnv {
  const environment = { ...process.env };

  // Keep Inspector on loopback with a fresh API token, ignoring inherited bypasses.
  delete environment.ALLOWED_ORIGINS;
  delete environment.MCP_INSPECTOR_API_TOKEN;
  delete environment.MCP_PROXY_AUTH_TOKEN;

  return {
    ...environment,
    HOST: "127.0.0.1",
    CLIENT_PORT: "6274",
    MCP_AUTO_OPEN_ENABLED: "true",
    DANGEROUSLY_BIND_ALL_INTERFACES: "false",
    DANGEROUSLY_OMIT_AUTH: "false",
  };
}
