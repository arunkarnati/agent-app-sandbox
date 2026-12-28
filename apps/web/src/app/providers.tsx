"use client";

import {
  CopilotKit,
  type ReactActivityMessageRenderer,
} from "@copilotkit/react-core/v2";
import { basicCatalogV1 } from "@copilotkit/a2ui-renderer";
import { z } from "zod";
import type { ReactNode } from "react";
import { DEFAULT_AGENT_ID, getProbeSessionId } from "@/lib/agentConfig";
import {
  A2UIExpressUpdateAdapterActivityRenderer,
  A2UIExpressIncrementalActivityRenderer,
  A2UIExpressPageBuilderActivityRenderer,
  A2UIMacroActivityRenderer,
  BasicCatalogA2UIActivityRenderer,
  CustomCatalogA2UIActivityRenderer,
  DirectAgUiBackendA2UIActivityRenderer,
  a2uiSurfaceActivityContentSchema,
} from "@/components/probes/A2UIChatActivityRenderer";

const a2uiActivityRenderers: ReactActivityMessageRenderer<
  z.infer<typeof a2uiSurfaceActivityContentSchema>
>[] = [
  {
    activityType: "a2ui-surface",
    agentId: getProbeSessionId("a2ui-chat-and-preview"),
    content: a2uiSurfaceActivityContentSchema,
    render: BasicCatalogA2UIActivityRenderer,
  },
  {
    activityType: "a2ui-surface",
    agentId: getProbeSessionId("a2ui-custom-catalog"),
    content: a2uiSurfaceActivityContentSchema,
    render: CustomCatalogA2UIActivityRenderer,
  },
  {
    activityType: "a2ui-surface",
    agentId: getProbeSessionId("a2ui-express-update-adapter"),
    content: a2uiSurfaceActivityContentSchema,
    render: A2UIExpressUpdateAdapterActivityRenderer,
  },
  {
    activityType: "a2ui-surface",
    agentId: getProbeSessionId("a2ui-express-incremental"),
    content: a2uiSurfaceActivityContentSchema,
    render: A2UIExpressIncrementalActivityRenderer,
  },
  {
    activityType: "a2ui-surface",
    agentId: getProbeSessionId("a2ui-express-page-builder"),
    content: a2uiSurfaceActivityContentSchema,
    render: A2UIExpressPageBuilderActivityRenderer,
  },
  {
    activityType: "a2ui-surface",
    agentId: getProbeSessionId("a2ui-macros"),
    content: a2uiSurfaceActivityContentSchema,
    render: A2UIMacroActivityRenderer,
  },
  {
    activityType: "a2ui-surface",
    agentId: getProbeSessionId("direct-ag-ui-backend"),
    content: a2uiSurfaceActivityContentSchema,
    render: DirectAgUiBackendA2UIActivityRenderer,
  },
];

export function Providers({ children }: { children: ReactNode }) {
  return (
    <CopilotKit
      runtimeUrl="/api/copilotkit"
      agent={DEFAULT_AGENT_ID}
      useSingleEndpoint={false}
      a2ui={{ catalog: basicCatalogV1 }}
      renderActivityMessages={a2uiActivityRenderers}
    >
      {children}
    </CopilotKit>
  );
}
