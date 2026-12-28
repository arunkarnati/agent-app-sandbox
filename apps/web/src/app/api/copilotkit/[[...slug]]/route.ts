import { HttpAgent } from "@ag-ui/client";
import { trace } from "@opentelemetry/api";
import { CopilotRuntime, createCopilotRuntimeHandler } from "@copilotkit/runtime/v2";
import {
  DIRECT_AG_UI_BACKEND_ID,
  RUNTIME_BOUNDARY_AGENT_ID,
  type AgentId,
} from "@/lib/agentConfig";
import { DIRECT_AG_UI_BACKEND_A2UI_CONFIG } from "@/lib/a2ui/directAgUiBackendConfig";
import basicCatalogV1Schema from "@/lib/a2ui/basicCatalogV1Schema.json";
import { SANDBOX_A2UI_CATALOG_ID } from "@/lib/a2ui/surfaceConfig";
import { agentUrl } from "@/lib/server/agentUrl";
import { captureRuntimeBoundaryFetch } from "@/lib/server/runtimeBoundaryFetch";
import {
  getProbeWorkflow,
  TRACE_WORKFLOW_ATTRIBUTE,
} from "@/lib/integrations/traces/workflows";

const directAgUiBackendUrl = process.env.AG_UI_BACKEND_URL ?? "http://127.0.0.1:8004/";
const BASIC_A2UI_CATALOG_ID = SANDBOX_A2UI_CATALOG_ID;
const dynamicStringSchema = {
  oneOf: [
    { type: "string" },
    {
      type: "object",
      properties: { "@path": { type: "string" } },
      required: ["@path"],
      additionalProperties: false,
    },
  ],
};
const basicA2UICatalogSchema = {
  catalogId: BASIC_A2UI_CATALOG_ID,
  protocolVersion: "1.0",
  components: {
    Card: {
      properties: { component: { const: "Card" }, child: { type: "string" } },
      required: ["component", "child"],
    },
    Column: {
      properties: {
        component: { const: "Column" },
        children: { type: "array", items: { type: "string" } },
        justify: {
          type: "string",
          enum: [
            "start",
            "center",
            "end",
            "spaceBetween",
            "spaceAround",
            "spaceEvenly",
            "stretch",
          ],
        },
        align: { type: "string", enum: ["start", "center", "end", "stretch"] },
        weight: { type: "number" },
      },
      required: ["component", "children"],
    },
    Divider: {
      properties: {
        component: { const: "Divider" },
        axis: { type: "string", enum: ["horizontal", "vertical"] },
        weight: { type: "number" },
      },
      required: ["component"],
    },
    Row: {
      properties: {
        component: { const: "Row" },
        children: { type: "array", items: { type: "string" } },
        justify: {
          type: "string",
          enum: [
            "start",
            "center",
            "end",
            "spaceBetween",
            "spaceAround",
            "spaceEvenly",
            "stretch",
          ],
        },
        align: { type: "string", enum: ["start", "center", "end", "stretch"] },
        weight: { type: "number" },
      },
      required: ["component", "children"],
    },
    Text: {
      properties: {
        component: { const: "Text" },
        text: dynamicStringSchema,
        variant: {
          type: "string",
          enum: ["caption", "body"],
        },
        weight: { type: "number" },
      },
      required: ["component", "text"],
    },
  },
};
const directAgUiBackendComponents = {
  VStack1Up: {
    properties: {
      component: { const: "VStack1Up" },
      children: { type: "array", items: { type: "string" } },
      className: { type: "string" },
    },
    required: ["component", "children"],
  },
  VStack: {
    properties: {
      component: { const: "VStack" },
      children: { type: "array", items: { type: "string" } },
      gap: { type: "string", enum: ["0", "1", "2", "3", "4", "6", "8", "12"] },
      className: { type: "string" },
    },
    required: ["component", "children"],
  },
  Loading: {
    properties: {
      component: { const: "Loading" },
      label: dynamicStringSchema,
    },
    required: ["component", "label"],
  },
  Heading: {
    properties: {
      component: { const: "Heading" },
      level: { type: "string", enum: ["1", "2", "3", "4", "5", "6"] },
      text: dynamicStringSchema,
      children: { type: "array", items: { type: "string" } },
      className: { type: "string" },
    },
    required: ["component", "level"],
  },
};
const directAgUiBackendCatalogSchema = {
  ...basicCatalogV1Schema,
  catalogId: DIRECT_AG_UI_BACKEND_A2UI_CONFIG.catalogId,
  components: {
    ...basicCatalogV1Schema.components,
    ...directAgUiBackendComponents,
  },
};

const agents = {
  demo_agent: new HttpAgent({
    url: agentUrl,
  }),
  human_approval_demo_agent: new HttpAgent({
    url: new URL("/debug/human-in-the-loop", agentUrl).toString(),
  }),
  a2ui_catalog_demo_agent: new HttpAgent({
    url: new URL("/debug/a2ui-catalog-demo", agentUrl).toString(),
  }),
  a2ui_express_update_adapter_probe_agent: new HttpAgent({
    url: new URL("/debug/a2ui-express-update-adapter-demo", agentUrl).toString(),
  }),
  a2ui_express_incremental_probe_agent: new HttpAgent({
    url: new URL("/debug/a2ui-express-incremental-demo", agentUrl).toString(),
  }),
  a2ui_express_page_builder_probe_agent: new HttpAgent({
    url: new URL("/debug/a2ui-express-page-builder-demo", agentUrl).toString(),
  }),
  a2ui_macro_probe_agent: new HttpAgent({
    url: new URL("/debug/a2ui-macros-demo", agentUrl).toString(),
  }),
  [RUNTIME_BOUNDARY_AGENT_ID]: new HttpAgent({
    url: agentUrl,
    fetch: captureRuntimeBoundaryFetch,
  }),
  // The MCP Apps server is attached to this runtime agent only.
  mcp_apps_demo_agent: new HttpAgent({
    url: new URL("/debug/mcp-apps-demo", agentUrl).toString(),
  }),
  // Advertise the direct AG-UI backend probe through the shared runtime info endpoint.
  direct_ag_ui_backend: new HttpAgent({
    url: directAgUiBackendUrl,
  }),
} satisfies Record<AgentId, HttpAgent>;

const directAgUiBackendRuntime = new CopilotRuntime({
  a2ui: {
    defaultCatalogId: DIRECT_AG_UI_BACKEND_A2UI_CONFIG.catalogId,
    injectA2UITool: false,
    schema: directAgUiBackendCatalogSchema,
  },
  agents: {
    [DIRECT_AG_UI_BACKEND_ID]: new HttpAgent({
      url: directAgUiBackendUrl,
    }),
  },
  identifyUser: () => ({ id: "local-sandbox", name: "Local Sandbox User" }),
});

const runtime = new CopilotRuntime({
  a2ui: {
    defaultCatalogId: BASIC_A2UI_CATALOG_ID,
    schema: basicA2UICatalogSchema,
  },
  agents,
  mcpApps: {
    servers: [
      {
        type: "http",
        url: "http://127.0.0.1:8000/mcp",
        serverId: "agent-tools-mcp",
        agentId: "mcp_apps_demo_agent",
      },
    ],
  },
  identifyUser: () => ({ id: "local-sandbox", name: "Local Sandbox User" }),
});

const handler = createCopilotRuntimeHandler({
  runtime,
  basePath: "/api/copilotkit",
});
const directAgUiBackendHandler = createCopilotRuntimeHandler({
  runtime: directAgUiBackendRuntime,
  basePath: "/api/copilotkit",
});

function getRequestAgentId(request: Request): string | undefined {
  const segments = new URL(request.url).pathname.split("/").filter(Boolean);
  const agentSegmentIndex = segments.lastIndexOf("agent");
  return agentSegmentIndex < 0 ? undefined : segments[agentSegmentIndex + 1];
}

async function post(request: Request): Promise<Response> {
  const workflow = getProbeWorkflow(request.headers.get("referer"));
  if (workflow) {
    trace.getActiveSpan()?.setAttribute(TRACE_WORKFLOW_ATTRIBUTE, workflow.id);
  }

  if (getRequestAgentId(request) === DIRECT_AG_UI_BACKEND_ID) {
    return directAgUiBackendHandler(request);
  }

  return handler(request);
}

export const GET = handler;
export const POST = post;
export const PATCH = handler;
export const DELETE = handler;
