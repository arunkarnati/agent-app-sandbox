export const MERMAID_DIAGRAMS = [
  {
    id: "app-service-map",
    title: "Application and service map",
    description:
      "Shows how the Next.js app, Agent API, MCP server, and optional observability services connect in the sandbox.",
    sourcePath: "diagrams/app-service-map.mmd",
  },
  {
    id: "web-spaces",
    title: "Web spaces",
    description:
      "Maps the dashboard, probes, playgrounds, integrations, references, and service guides to their routes and shared shells.",
    sourcePath: "diagrams/web-spaces.mmd",
  },
  {
    id: "agent-api-run-flow",
    title: "Agent API run flow",
    description:
      "Traces an AG-UI request through FastAPI and the Pydantic AI agent loop, including tool execution and streamed events.",
    sourcePath: "diagrams/agent-api-run-flow.mmd",
  },
  {
    id: "client-server-flow",
    title: "Agent Tools MCP client and server flow",
    description:
      "Shows how the browser probes, Agent API, developer clients, and other MCP clients connect to the Agent Tools MCP server.",
    sourcePath: "services/agent-tools-mcp/diagrams/client-server-flow.mmd",
  },
  {
    id: "otel-trace-path",
    title: "OpenTelemetry trace path",
    description:
      "Shows which browser, runtime, agent, and MCP requests emit spans to Jaeger and where trace context is propagated.",
    sourcePath: "docs/diagrams/otel-trace-path.mmd",
  },
  {
    id: "model-retry-scope",
    title: "Model retry scope and feedback",
    description:
      "Shows how a local retry loop repeats only one section designer call, and how a tool-level retry returns feedback to the calling model.",
    sourcePath: "docs/diagrams/model-retry-scope.mmd",
  },
  {
    id: "a2ui-v1-0-flow",
    title: "A2UI v1.0 request and rendering flow",
    description:
      "Follows a chat request through CopilotKit Runtime and the Agent API to browser-side A2UI v1.0 rendering and inspection.",
    sourcePath: "docs/diagrams/a2ui-v1-0-flow.mmd",
  },
  {
    id: "a2ui-express-update-adapter-probe-flow",
    title: "A2UI Express probe and activity replay",
    description:
      "Shows how a model-authored Express snapshot is adapted, validated, emitted as activity, and saved for read-only replay.",
    sourcePath: "docs/diagrams/a2ui-express-update-adapter-probe.mmd",
  },
  {
    id: "a2ui-express-incremental-probe-flow",
    title: "A2UI Express incremental follow-up edits",
    description:
      "Shows how targeted Express edits compile into validated cumulative A2UI updates across follow-up turns.",
    sourcePath: "docs/diagrams/a2ui-express-incremental-probe.mmd",
  },
  {
    id: "a2ui-express-page-builder-probe-flow",
    title: "A2UI Express page build and follow-up edit",
    description:
      "Shows how a scaffold is filled and revised with section-scoped Express updates that are compiled against current SDK state.",
    sourcePath: "docs/diagrams/a2ui-express-page-builder-probe.mmd",
  },
  {
    id: "a2ui-template-generation",
    title: "A2UI template generation flow",
    description:
      "Shows how generated and authored listing templates are prepared, cached, and paired with synthetic record data.",
    sourcePath: "docs/diagrams/a2ui-template-generation.mmd",
  },
  {
    id: "a2ui-template-runtime",
    title: "A2UI template runtime flow",
    description:
      "Traces a template request from chat through the Agent API to backend template selection, hydration, preview, and inspection.",
    sourcePath: "docs/diagrams/a2ui-template-runtime.mmd",
  },
] as const;

export const DIAGRAM_DIRECTORY_DESCRIPTION =
  "Browse diagrams of the sandbox architecture and workflows. Open one to see what it explains, zoom, pan, fit it to the viewer, or inspect its source.";

export type MermaidDiagramId = (typeof MERMAID_DIAGRAMS)[number]["id"];

export function getMermaidDiagram(id: string) {
  return MERMAID_DIAGRAMS.find((diagram) => diagram.id === id);
}

export function getMermaidDiagramIdForLink(
  documentPath: string,
  href: string | undefined,
): MermaidDiagramId | undefined {
  if (!href) {
    return undefined;
  }

  try {
    const appOrigin = "https://agent-stack-sandbox.invalid";
    const documentUrl = new URL(documentPath, `${appOrigin}/`);
    const targetUrl = new URL(href, documentUrl);
    if (targetUrl.origin !== appOrigin) {
      return undefined;
    }

    const sourcePath = decodeURIComponent(targetUrl.pathname).slice(1);
    return MERMAID_DIAGRAMS.find((diagram) => diagram.sourcePath === sourcePath)?.id;
  } catch {
    return undefined;
  }
}
