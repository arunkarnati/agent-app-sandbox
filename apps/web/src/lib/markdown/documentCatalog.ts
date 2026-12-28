export const REFERENCE_DOCUMENT_CATALOG = [
  {
    sourcePath: "docs/a2ui-flow.md",
    title: "A2UI Flow",
    description:
      "Trace how sandbox agent requests, A2UI events, and browser rendering flow through the supported A2UI examples.",
  },
  {
    sourcePath: "docs/a2ui-template-persistence.md",
    title: "A2UI Template Persistence",
    description:
      "Follow the local workflow for saving reusable A2UI v1.0 structure separately from its hydration data and rendering it again.",
  },
  {
    sourcePath: "docs/a2ui-template-flow.md",
    title: "A2UI Template Flow",
    description:
      "Compare model-generated and backend-authored A2UI template flows, including cache behavior and data hydration.",
  },
  {
    sourcePath: "docs/agent-evaluations.md",
    title: "Agent Evaluations",
    description:
      "Understand the sandbox's agent evaluation evidence, how checks are run, and what their results do and do not establish.",
  },
  {
    sourcePath: "docs/agent-skill-authoring.md",
    title: "Agent Skill Authoring",
    description:
      "Create and validate reusable runtime Agent Skills for the sandbox's agent workflows.",
  },
  {
    sourcePath: "docs/agent-smoke-prompts.md",
    title: "Agent Smoke Prompts",
    description:
      "Find copy-ready synthetic prompts and expected observations for manually checking the sandbox's probes and workflows.",
  },
  {
    sourcePath: "docs/architecture.md",
    title: "Architecture",
    description:
      "Understand the sandbox's applications, services, runtime boundaries, and main request paths.",
  },
  {
    sourcePath: "docs/glossary.md",
    title: "Glossary",
    description:
      "Look up the terms and component names used across the Agent Stack Sandbox.",
  },
  {
    sourcePath: "docs/http-error-codes.md",
    title: "HTTP Error Codes",
    description:
      "Understand the error statuses used by sandbox APIs, what each one means here, and what to check next.",
  },
  {
    sourcePath: "docs/human-in-the-loop.md",
    title: "Human-in-the-loop Approval",
    description:
      "Learn how backend-enforced approval works in the synthetic Human-in-the-loop probe.",
  },
  {
    sourcePath: "docs/integrations/agent-api.md",
    title: "Agent API Workbench Guide",
    description:
      "Configure and use the local Agent API workbench to inspect backend capabilities and run bounded synthetic checks.",
  },
  {
    sourcePath: "docs/integrations/agent-runtime.md",
    title: "Agent Runtime Workbench Guide",
    description:
      "Configure the external Agent Runtime connection and understand its read-only prompt and confirmed DEV skill-run boundaries.",
  },
  {
    sourcePath: "docs/integrations/connector-authoring.md",
    title: "Integration Connector Authoring",
    description:
      "Add a live service connector using the sandbox's server-side integration boundaries and shared workbench capabilities.",
  },
  {
    sourcePath: "docs/local-observability.md",
    title: "Local Observability",
    description:
      "Enable local trace capture, find spans in Jaeger, and understand what prompt or tool content may be recorded.",
  },
  {
    sourcePath: "docs/local-configuration.md",
    title: "Local Configuration",
    description:
      "Understand which local settings the configuration page shows and how credential and URL values are redacted.",
  },
  {
    sourcePath: "docs/probe-authoring.md",
    title: "Probe Authoring",
    description:
      "Add a focused probe using the shared session, chat, inspector, service dependency, and smoke-check patterns.",
  },
  {
    sourcePath: "docs/public-release-checklist.md",
    title: "Public Release Checklist",
    description:
      "Review the sandbox for synthetic data, safe configuration, documented setup, and other public-release requirements.",
  },
  {
    sourcePath: "docs/service-workbench.md",
    title: "Service Workbench Guide",
    description:
      "Understand the service workbench boundaries and the steps for adding a connector to the integration catalog.",
  },
  {
    sourcePath: "docs/web-space-selection.md",
    title: "Web Space Selection Guide",
    description:
      "Choose whether a workflow belongs in the dashboard, a probe, an integration, a reference, a playground, or an inspector panel.",
  },
] as const;

export const REFERENCE_DOCUMENTS = Object.freeze(
  REFERENCE_DOCUMENT_CATALOG.map(({ sourcePath }) => sourcePath),
);

export function getReferenceDocumentPurpose(sourcePath: string) {
  return REFERENCE_DOCUMENT_CATALOG.find(
    (document) => document.sourcePath === sourcePath,
  )?.description;
}

export const SERVICE_GUIDE_DOCUMENTS = {
  project: {
    sourcePath: "README.md",
    href: "/service-guides/web",
    description:
      "Use the project guide to set up the sandbox, run its web app and services, and understand the repository's main workflows.",
  },
  "agent-api": {
    sourcePath: "services/agent-api/README.md",
    href: "/service-guides/agent-api",
    description:
      "Use the Agent API guide to configure, run, and inspect the FastAPI and Pydantic AI service, including its AG-UI and A2UI workflows.",
  },
  "agent-tools-mcp": {
    sourcePath: "services/agent-tools-mcp/README.md",
    href: "/service-guides/agent-tools-mcp",
    description:
      "Use the Agent Tools MCP guide to configure and run the local MCP server, discover its tool groups, and connect supported clients.",
  },
} as const;

export function resolveMarkdownLink(documentPath: string, href: string | undefined) {
  if (!href || /^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(href)) {
    return href;
  }

  const origin = "https://agent-stack-sandbox.invalid";
  const documentUrl = new URL(documentPath, `${origin}/`);
  const target = new URL(href, documentUrl);
  const sourcePath = decodeURIComponent(target.pathname).slice(1);
  const suffix = `${target.search}${target.hash}`;
  const guide = Object.values(SERVICE_GUIDE_DOCUMENTS).find(
    (candidate) => candidate.sourcePath === sourcePath,
  );
  if (guide) {
    return `${guide.href}${suffix}`;
  }

  if (REFERENCE_DOCUMENTS.some((path) => path === sourcePath)) {
    return `/${sourcePath}${suffix}`;
  }

  const view = sourcePath.endsWith("/") ? "tree" : "blob";
  return `https://github.com/arunkarnati/agent-stack-sandbox/${view}/main${target.pathname}${suffix}`;
}
