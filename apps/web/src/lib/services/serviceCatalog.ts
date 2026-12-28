export interface ServiceDefinition {
  id: string;
  name: string;
  description: string;
  guideId: ServiceGuideId;
  host: string;
  port: number;
  endpoint: string;
  endpointHref: string;
  endpointTarget?: "_blank";
  protocol: string;
  launchable: boolean;
  paletteActions?: readonly ServicePaletteAction[];
  toolInventory?: "agent-api" | "mcp";
  consumes: readonly string[];
}

export type ServicePaletteAction = {
  type: "open-endpoint" | "copy-endpoint";
  label: string;
  requiresReachable?: boolean;
};

export type ServiceGuideId = "project" | "agent-api" | "agent-tools-mcp";

const SERVICE_CATALOG_DATA = [
  {
    id: "web",
    name: "Web dashboard",
    description: "Next.js dashboard, CopilotKit runtime, and A2UI probes.",
    guideId: "project",
    host: "127.0.0.1",
    port: 3000,
    endpoint: "http://127.0.0.1:3000",
    endpointHref: "http://127.0.0.1:3000",
    protocol: "HTTP",
    launchable: false,
    consumes: ["Agent API"],
  },
  {
    id: "agent-api",
    name: "Agent API",
    description: "FastAPI, Pydantic AI, AG-UI streaming, and A2UI output.",
    guideId: "agent-api",
    host: "127.0.0.1",
    port: 8003,
    endpoint: "http://127.0.0.1:8003/",
    endpointHref: "http://127.0.0.1:8003/docs",
    endpointTarget: "_blank",
    protocol: "AG-UI over HTTP",
    launchable: true,
    paletteActions: [
      {
        type: "open-endpoint",
        label: "Open Agent API docs",
        requiresReachable: true,
      },
      { type: "copy-endpoint", label: "Copy Agent API endpoint" },
    ],
    toolInventory: "agent-api",
    consumes: ["Gemini API", "listing-data"],
  },
  {
    id: "agent-tools-mcp",
    name: "Agent Tools MCP",
    description: "Streamable HTTP MCP endpoint for Codex and other MCP clients.",
    guideId: "agent-tools-mcp",
    host: "127.0.0.1",
    port: 8000,
    endpoint: "http://127.0.0.1:8000/mcp",
    endpointHref: "http://127.0.0.1:8000/mcp",
    endpointTarget: "_blank",
    protocol: "MCP over Streamable HTTP",
    launchable: true,
    paletteActions: [{ type: "copy-endpoint", label: "Copy Agent Tools MCP endpoint" }],
    toolInventory: "mcp",
    consumes: ["Agent API", "listing-data"],
  },
  {
    id: "mcp-inspector",
    name: "MCP Inspector",
    description:
      "Preconfigured MCP browser inspector; starts Agent Tools MCP if needed.",
    guideId: "agent-tools-mcp",
    host: "127.0.0.1",
    port: 6274,
    endpoint: "http://127.0.0.1:6274",
    endpointHref: "http://127.0.0.1:6274",
    endpointTarget: "_blank",
    protocol: "MCP Inspector over HTTP",
    launchable: true,
    paletteActions: [
      {
        type: "open-endpoint",
        label: "Open MCP Inspector",
        requiresReachable: true,
      },
    ],
    consumes: ["Agent Tools MCP"],
  },
  {
    id: "jaeger",
    name: "Jaeger",
    description: "Optional local OpenTelemetry trace collector and viewer.",
    guideId: "project",
    host: "127.0.0.1",
    port: 16686,
    endpoint: "http://127.0.0.1:16686",
    endpointHref: "http://127.0.0.1:16686",
    endpointTarget: "_blank",
    protocol: "OTLP/HTTP traces; Jaeger UI over HTTP",
    launchable: true,
    paletteActions: [
      {
        type: "open-endpoint",
        label: "Open Jaeger",
        requiresReachable: true,
      },
    ],
    consumes: ["Web app traces", "Agent API traces"],
  },
] as const satisfies readonly ServiceDefinition[];

export const SERVICE_CATALOG: readonly ServiceDefinition[] = SERVICE_CATALOG_DATA;

export type ServiceId = (typeof SERVICE_CATALOG_DATA)[number]["id"];

export const SHARED_COMPONENTS = [
  {
    name: "listing-data",
    description: "Shared validated contract and synthetic listing artifact.",
    usedBy: ["Agent API", "Agent Tools MCP"],
  },
  {
    name: "Gemini API",
    description: "External model provider used for agent inference.",
    usedBy: ["Agent API"],
  },
];
