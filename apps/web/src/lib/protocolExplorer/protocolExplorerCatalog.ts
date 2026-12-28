import a2uiAgentToRendererSchema from "./schemas/a2ui-agent-to-renderer-v1.0.json";
import a2uiCatalogDefinitionSchema from "./schemas/a2ui-catalog-definition-v1.0.json";
import a2uiCommonTypesSchema from "./schemas/a2ui-common-types-v1.0.json";
import agUiSchema from "./schemas/ag-ui-v1.0.json";

type JsonSchema = {
  $ref?: string;
  const?: unknown;
  description?: string;
  enum?: unknown[];
  items?: JsonSchema;
  oneOf?: JsonSchema[];
  anyOf?: JsonSchema[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  title?: string;
  type?: string | string[];
};

type JsonSchemaDocument = {
  $defs?: Record<string, JsonSchema>;
  definitions?: Record<string, JsonSchema>;
};

export type ProtocolExplorerField = {
  name: string;
  type: string;
  description: string;
  required: boolean;
};

export type ProtocolExplorerEntry = {
  id: string;
  protocolId: string;
  protocolName: string;
  version: string;
  sourceUrl: string;
  title: string;
  kind: string;
  description: string;
  fields: ProtocolExplorerField[];
  schema?: JsonSchema;
};

export const PROTOCOL_EXPLORER_PROTOCOLS = [
  {
    id: "ag-ui",
    name: "AG-UI",
    version: "1.0",
    layer: "Interaction protocol",
    summary:
      "Typed requests and events carry agent runs, messages, tool calls, and state between an agent and a frontend.",
    sourceUrl: "https://ag-ui.com/spec/1.0/",
    exampleTitle: "Start a run",
    example: JSON.stringify(
      {
        type: "RUN_STARTED",
        threadId: "thread_demo_1",
        runId: "run_demo_1",
      },
      null,
      2,
    ),
    exampleFormat: "JSON event",
  },
  {
    id: "a2ui",
    name: "A2UI",
    version: "1.0",
    layer: "UI payload protocol",
    summary:
      "Structured messages describe UI surfaces and data that a renderer turns into native interface elements.",
    sourceUrl: "https://a2ui.org/specification/v1.0-a2ui/",
    exampleTitle: "Create a surface",
    example: JSON.stringify(
      {
        version: "1.0",
        createSurface: {
          surfaceId: "playground-status-card",
          catalogId: "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json",
          components: [
            { id: "root", component: "Card", child: "content" },
            {
              id: "content",
              component: "Column",
              children: ["title", "summary"],
            },
            { id: "title", component: "Text", text: { "@path": "/title" } },
            { id: "summary", component: "Text", text: { "@path": "/summary" } },
          ],
          dataModel: {
            title: "Template ready",
            summary: "A surface combines a component tree with data.",
          },
        },
      },
      null,
      2,
    ),
    exampleFormat: "JSON message",
  },
  {
    id: "sse",
    name: "SSE",
    version: "WHATWG Living Standard",
    layer: "Transport framing",
    summary:
      "A UTF-8 text stream frames server-to-client events; the application protocol defines what each data payload means.",
    sourceUrl: "https://html.spec.whatwg.org/multipage/server-sent-events.html",
    exampleTitle: "One event stream",
    example: 'id: 42\nevent: update\ndata: {"state":"ready"}\n\n: keep-alive\n\n',
    exampleFormat: "text/event-stream",
  },
] as const;

export type ProtocolSnapshot = {
  id: string;
  protocolId: string;
  protocolName: string;
  version: string;
  title: string;
  description: string;
  sourceUrl: string;
  format: string;
  example: string;
};

export const PROTOCOL_EXPLORER_SNAPSHOTS: ProtocolSnapshot[] = [
  ...PROTOCOL_EXPLORER_PROTOCOLS.map((protocol) => ({
    id: protocol.id,
    protocolId: protocol.id,
    protocolName: protocol.name,
    version: protocol.version,
    title: protocol.exampleTitle,
    description: protocol.summary,
    sourceUrl: protocol.sourceUrl,
    format: protocol.exampleFormat,
    example: protocol.example,
  })),
  {
    id: "mcp:tools-call",
    protocolId: "mcp",
    protocolName: "MCP",
    version: "2026-07-28",
    title: "Call a listing tool",
    description:
      "Modern Streamable HTTP tools/call request body for the sandbox listing tool. HTTP headers are omitted; the required per-request protocol metadata is included.",
    sourceUrl: "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
    format: "JSON-RPC request body",
    example: JSON.stringify(
      {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "get_sample_sale_listing",
          arguments: { record_id: "LISTING-1" },
          _meta: {
            "io.modelcontextprotocol/protocolVersion": "2026-07-28",
            "io.modelcontextprotocol/clientInfo": {
              name: "agent-stack-sandbox-web-probe",
              version: "0.1.0",
            },
            "io.modelcontextprotocol/clientCapabilities": {},
          },
        },
      },
      null,
      2,
    ),
  },
];

const AG_UI_SOURCE_URL =
  "https://github.com/ag-ui-protocol/ag-ui/blob/fdbca490dc90fd8fbce2b342df79383bd70559af/docs/spec/1.0/schema.json";
const A2UI_AGENT_SCHEMA_URL =
  "https://github.com/a2ui-project/a2ui/blob/24d1bf9c830071f74c9c908433e73cc6cbe0aa33/specification/v1_0/json/agent_to_renderer.json";
const A2UI_COMMON_SCHEMA_URL =
  "https://github.com/a2ui-project/a2ui/blob/24d1bf9c830071f74c9c908433e73cc6cbe0aa33/specification/v1_0/json/common_types.json";
const A2UI_CATALOG_SCHEMA_URL =
  "https://github.com/a2ui-project/a2ui/blob/24d1bf9c830071f74c9c908433e73cc6cbe0aa33/specification/v1_0/json/catalog_definition.json";

const SCHEMA_SOURCES = [
  {
    protocolId: "ag-ui",
    protocolName: "AG-UI",
    version: "1.0",
    sourceUrl: AG_UI_SOURCE_URL,
    schema: agUiSchema as unknown as JsonSchemaDocument,
  },
  {
    protocolId: "a2ui",
    protocolName: "A2UI",
    version: "1.0",
    sourceUrl: A2UI_AGENT_SCHEMA_URL,
    schema: a2uiAgentToRendererSchema as unknown as JsonSchemaDocument,
  },
  {
    protocolId: "a2ui",
    protocolName: "A2UI",
    version: "1.0",
    sourceUrl: A2UI_COMMON_SCHEMA_URL,
    schema: a2uiCommonTypesSchema as unknown as JsonSchemaDocument,
  },
  {
    protocolId: "a2ui",
    protocolName: "A2UI",
    version: "1.0",
    sourceUrl: A2UI_CATALOG_SCHEMA_URL,
    schema: a2uiCatalogDefinitionSchema as unknown as JsonSchemaDocument,
  },
] as const;

const SSE_FIELDS: ProtocolExplorerField[] = [
  {
    name: "data",
    type: "string (repeatable)",
    description: "Event data. Multiple data lines are joined with newline characters.",
    required: false,
  },
  {
    name: "event",
    type: "string",
    description: "Sets the event type dispatched to the client; defaults to message.",
    required: false,
  },
  {
    name: "id",
    type: "string",
    description:
      "Updates the last event ID, which the client can send when reconnecting.",
    required: false,
  },
  {
    name: "retry",
    type: "integer",
    description: "Sets the reconnection delay in milliseconds when the value is valid.",
    required: false,
  },
  {
    name: ": comment",
    type: "line",
    description:
      "A comment line, commonly used as a keep-alive; it does not dispatch an event.",
    required: false,
  },
  {
    name: "blank line",
    type: "delimiter",
    description:
      "Terminates an event block and triggers dispatch when it contains data.",
    required: true,
  },
];

function getSchemaType(schema: JsonSchema): string {
  if (schema.const !== undefined) {
    return `constant ${JSON.stringify(schema.const)}`;
  }

  if (schema.enum) {
    return `enum (${schema.enum.map((value) => JSON.stringify(value)).join(", ")})`;
  }

  if (schema.$ref) {
    return schema.$ref.split("/").at(-1) ?? "reference";
  }

  if (schema.type) {
    const type = Array.isArray(schema.type) ? schema.type.join(" | ") : schema.type;
    return schema.items ? `${type} of ${getSchemaType(schema.items)}` : type;
  }

  if (schema.oneOf || schema.anyOf) {
    return `union (${(schema.oneOf ?? schema.anyOf)?.length ?? 0} variants)`;
  }

  if (schema.properties) {
    return "object";
  }

  return "schema";
}

function getEntryKind(name: string, schema: JsonSchema): string {
  const eventType = schema.properties?.type?.const;
  if (typeof eventType === "string") {
    return eventType;
  }

  if (name.endsWith("Event")) {
    return "Event";
  }

  if (name.endsWith("Message")) {
    return "Message";
  }

  return "Schema";
}

function humanizeName(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2");
}

function getFieldDescription(name: string, schema: JsonSchema): string {
  if (schema.description) {
    return schema.description;
  }

  if (name === "type" && schema.const !== undefined) {
    return "Discriminator for this event type.";
  }

  if (name === "version" && schema.const !== undefined) {
    return "Protocol version for this message.";
  }

  return "No field description in this schema.";
}

function collectSchemaFields(
  schema: JsonSchema,
  prefix = "",
  depth = 0,
): ProtocolExplorerField[] {
  const requiredFields = new Set(schema.required ?? []);

  return Object.entries(schema.properties ?? {}).flatMap(([fieldName, fieldSchema]) => {
    const name = prefix ? `${prefix}.${fieldName}` : fieldName;
    const nestedSchema = fieldSchema.items ?? fieldSchema;
    const nestedPrefix = fieldSchema.items ? `${name}[]` : name;
    const nestedFields =
      depth < 3 && nestedSchema.properties
        ? collectSchemaFields(nestedSchema, nestedPrefix, depth + 1)
        : [];

    return [
      {
        name,
        type: getSchemaType(fieldSchema),
        description: getFieldDescription(fieldName, fieldSchema),
        required: requiredFields.has(fieldName),
      },
      ...nestedFields,
    ];
  });
}

function createSchemaEntries(): ProtocolExplorerEntry[] {
  return SCHEMA_SOURCES.flatMap((source) => {
    const definitions = source.schema.$defs ?? source.schema.definitions ?? {};

    return Object.entries(definitions).map(([name, schema]) => {
      return {
        id: `${source.protocolId}:${name}`,
        protocolId: source.protocolId,
        protocolName: source.protocolName,
        version: source.version,
        sourceUrl: source.sourceUrl,
        title: schema.title ?? humanizeName(name),
        kind: getEntryKind(name, schema),
        description: schema.description ?? `${humanizeName(name)} schema definition.`,
        fields: collectSchemaFields(schema),
        schema,
      };
    });
  });
}

export const PROTOCOL_EXPLORER_ENTRIES: ProtocolExplorerEntry[] = [
  ...createSchemaEntries(),
  {
    id: "sse:event-stream",
    protocolId: "sse",
    protocolName: "SSE",
    version: "WHATWG Living Standard",
    sourceUrl: "https://html.spec.whatwg.org/multipage/server-sent-events.html",
    title: "Event stream block",
    kind: "Text framing",
    description:
      "An event stream is UTF-8 text. Fields are line-oriented, and a blank line ends an event block.",
    fields: SSE_FIELDS,
  },
];
