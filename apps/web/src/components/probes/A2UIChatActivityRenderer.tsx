"use client";

import { A2UIProvider, A2UIRenderer } from "@copilotkit/a2ui-renderer";
import type { Message } from "@ag-ui/client";
import type { ComponentProps } from "react";
import { DeveloperToolActionButton } from "@/components/shared/DeveloperToolActionButton";
import { z } from "zod";
import { useGeneratedSurfaceUpdates } from "@/hooks/useGeneratedSurfaceUpdates";
import { filterA2UIActivityOperations } from "@/lib/a2ui/a2uiActivityFilter";
import { DIRECT_AG_UI_BACKEND_A2UI_CONFIG } from "@/lib/a2ui/directAgUiBackendConfig";
import { directAgUiBackendCatalog } from "@/lib/a2ui/directAgUiBackendCatalog";
import { getLatestA2UIActivityMessage } from "@/lib/a2ui/a2uiMessages";
import {
  A2UI_UPDATE_ADAPTER_PROBE_CATALOG_ID,
  A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID,
  a2uiUpdateAdapterProbeCatalog,
} from "@/lib/a2ui/updateAdapterProbeCatalog";
import {
  A2UI_INCREMENTAL_EXPRESS_SURFACE_ID,
  A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
  SANDBOX_A2UI_CATALOG_ID,
  SANDBOX_A2UI_SURFACE_ID,
} from "@/lib/a2ui/surfaceConfig";
import {
  A2UI_CUSTOM_CATALOG_PROBE_ID,
  customCatalogProbeCatalog,
} from "@/lib/a2ui/customCatalogProbeCatalog";
import type { ReactActivityMessageRenderer } from "@copilotkit/react-core/v2";

export const a2uiSurfaceActivityContentSchema = z.object({
  a2ui_operations: z.array(z.record(z.string(), z.unknown())),
});

type A2UIActivityContent = z.infer<typeof a2uiSurfaceActivityContentSchema>;
type A2UIActivityRendererProps = ComponentProps<
  ReactActivityMessageRenderer<A2UIActivityContent>["render"]
>;
type A2UIActivityRendererConfiguration = {
  surfaceId: string;
  renderInChat?: true;
  catalogIdOverride?: string;
  catalog?: ComponentProps<typeof A2UIProvider>["catalog"];
  surfaceBootstrap?: {
    protocolVersion: "1.0";
    catalogId: string;
  };
};
const BASIC_CATALOG_CONFIGURATION = {
  surfaceId: SANDBOX_A2UI_SURFACE_ID,
  renderInChat: true,
} satisfies A2UIActivityRendererConfiguration;
const CUSTOM_CATALOG_CONFIGURATION = {
  surfaceId: SANDBOX_A2UI_SURFACE_ID,
  catalogIdOverride: A2UI_CUSTOM_CATALOG_PROBE_ID,
  catalog: customCatalogProbeCatalog,
} satisfies A2UIActivityRendererConfiguration;
const EXPRESS_UPDATE_ADAPTER_CONFIGURATION = {
  surfaceId: A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID,
  catalogIdOverride: A2UI_UPDATE_ADAPTER_PROBE_CATALOG_ID,
  catalog: a2uiUpdateAdapterProbeCatalog,
  surfaceBootstrap: {
    protocolVersion: "1.0",
    catalogId: A2UI_UPDATE_ADAPTER_PROBE_CATALOG_ID,
  },
} satisfies A2UIActivityRendererConfiguration;
const EXPRESS_INCREMENTAL_CONFIGURATION = {
  surfaceId: A2UI_INCREMENTAL_EXPRESS_SURFACE_ID,
  surfaceBootstrap: {
    protocolVersion: "1.0",
    catalogId: SANDBOX_A2UI_CATALOG_ID,
  },
} satisfies A2UIActivityRendererConfiguration;
const EXPRESS_PAGE_BUILDER_CONFIGURATION = {
  surfaceId: A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
  surfaceBootstrap: {
    protocolVersion: "1.0",
    catalogId: SANDBOX_A2UI_CATALOG_ID,
  },
} satisfies A2UIActivityRendererConfiguration;
const A2UI_MACRO_CONFIGURATION = {
  surfaceId: "a2ui-macro-surface",
  surfaceBootstrap: {
    protocolVersion: "1.0",
    catalogId: SANDBOX_A2UI_CATALOG_ID,
  },
} satisfies A2UIActivityRendererConfiguration;
const DIRECT_AG_UI_BACKEND_CONFIGURATION = {
  surfaceId: DIRECT_AG_UI_BACKEND_A2UI_CONFIG.surfaceId,
  renderInChat: true,
  catalogIdOverride: DIRECT_AG_UI_BACKEND_A2UI_CONFIG.catalogId,
  catalog: directAgUiBackendCatalog,
  surfaceBootstrap: {
    protocolVersion: DIRECT_AG_UI_BACKEND_A2UI_CONFIG.protocolVersion,
    catalogId: DIRECT_AG_UI_BACKEND_A2UI_CONFIG.catalogId,
  },
} satisfies A2UIActivityRendererConfiguration;

function EmbeddedSurface({
  messages,
  configuration,
}: {
  messages: Message[];
  configuration: A2UIActivityRendererConfiguration;
}) {
  useGeneratedSurfaceUpdates(messages, configuration);

  return (
    <A2UIRenderer
      surfaceId={configuration.surfaceId}
      className="min-h-48 overflow-auto"
      fallback={<p className="text-sm text-slate-500">Rendering the A2UI surface…</p>}
    />
  );
}

function A2UIChatActivityRenderer({
  message,
  agent,
  configuration,
}: A2UIActivityRendererProps & {
  configuration: A2UIActivityRendererConfiguration;
}) {
  if (configuration.renderInChat !== true) return null;

  const messages = agent?.messages ?? [];
  const parsedContent = a2uiSurfaceActivityContentSchema.safeParse(message.content);
  const isSupportedActivity =
    parsedContent.success &&
    filterA2UIActivityOperations(parsedContent.data.a2ui_operations, {
      surfaceId: configuration.surfaceId,
      catalogIdOverride: configuration.catalogIdOverride,
    }) !== undefined;
  const latestActivity = getLatestA2UIActivityMessage(messages);
  const firstSnapshotForLatestActivity = messages.find(
    (candidate) =>
      candidate.role === "activity" &&
      candidate.activityType === "a2ui-surface" &&
      candidate.id === latestActivity?.id,
  );
  const rendersLatestActivity =
    firstSnapshotForLatestActivity === message ||
    (firstSnapshotForLatestActivity?.id === message.id &&
      JSON.stringify(firstSnapshotForLatestActivity.content) ===
        JSON.stringify(message.content));
  const latestContent = a2uiSurfaceActivityContentSchema.safeParse(
    latestActivity?.content,
  );
  const latestBatch = latestContent.success
    ? filterA2UIActivityOperations(latestContent.data.a2ui_operations, {
        surfaceId: configuration.surfaceId,
        catalogIdOverride: configuration.catalogIdOverride,
      })
    : undefined;

  // Keep the card mounted on the scaffold snapshot; its renderer hook applies later
  // snapshots for this activity as hydration arrives.
  if (!rendersLatestActivity || !isSupportedActivity) {
    return null;
  }

  return (
    <div className="my-2 w-full rounded-xl border border-indigo-200 bg-white p-3 shadow-sm">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-indigo-700">
        A2UI surface
      </p>
      <A2UIProvider catalog={configuration.catalog}>
        <EmbeddedSurface messages={messages} configuration={configuration} />
      </A2UIProvider>
      {latestBatch && latestActivity?.id ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <DeveloperToolActionButton
            label="Open snapshot in A2UI tools"
            payload={{
              kind: "a2ui-snapshot",
              activityId: latestActivity.id,
              surfaceId: configuration.surfaceId,
              catalogId:
                configuration.catalogIdOverride ?? latestBatch.protocol.catalogId,
              operations: latestBatch.operations,
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

export function BasicCatalogA2UIActivityRenderer(props: A2UIActivityRendererProps) {
  return (
    <A2UIChatActivityRenderer {...props} configuration={BASIC_CATALOG_CONFIGURATION} />
  );
}

export function CustomCatalogA2UIActivityRenderer(props: A2UIActivityRendererProps) {
  return (
    <A2UIChatActivityRenderer {...props} configuration={CUSTOM_CATALOG_CONFIGURATION} />
  );
}

export function A2UIExpressUpdateAdapterActivityRenderer(
  props: A2UIActivityRendererProps,
) {
  return (
    <A2UIChatActivityRenderer
      {...props}
      configuration={EXPRESS_UPDATE_ADAPTER_CONFIGURATION}
    />
  );
}

export function A2UIExpressIncrementalActivityRenderer(
  props: A2UIActivityRendererProps,
) {
  return (
    <A2UIChatActivityRenderer
      {...props}
      configuration={EXPRESS_INCREMENTAL_CONFIGURATION}
    />
  );
}

export function A2UIExpressPageBuilderActivityRenderer(
  props: A2UIActivityRendererProps,
) {
  return (
    <A2UIChatActivityRenderer
      {...props}
      configuration={EXPRESS_PAGE_BUILDER_CONFIGURATION}
    />
  );
}

export function A2UIMacroActivityRenderer(props: A2UIActivityRendererProps) {
  return (
    <A2UIChatActivityRenderer {...props} configuration={A2UI_MACRO_CONFIGURATION} />
  );
}

export function DirectAgUiBackendA2UIActivityRenderer(
  props: A2UIActivityRendererProps,
) {
  return (
    <A2UIChatActivityRenderer
      {...props}
      configuration={DIRECT_AG_UI_BACKEND_CONFIGURATION}
    />
  );
}
