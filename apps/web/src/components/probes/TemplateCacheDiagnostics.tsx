"use client";

import { useEffect, useState } from "react";
import { useAgent } from "@copilotkit/react-core/v2";
import type { Message } from "@ag-ui/client";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import { z } from "zod";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import { ProbeTabs } from "@/components/shared/ProbeTabs";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { getLatestA2UIToolResult } from "@/lib/a2ui/a2uiMessages";

const templateCacheInventorySchema = z.object({
  templates: z.array(
    z.object({
      template_id: z.string(),
      source_type: z.enum(["authored", "generated"]),
      cache_key: z.object({
        template_id: z.string(),
        catalog_id: z.string(),
        protocol_version: z.string(),
        template_version: z.string(),
        default_selection_key: z.string(),
        surface_id: z.string(),
      }),
      component_ids: z.array(z.string()),
      required_data_paths: z.array(z.string()),
      source_available: z.boolean(),
      cache_hits: z.number(),
      cache_misses: z.number(),
      compiler_invocations: z.number(),
      designer_invocations: z.number(),
    }),
  ),
});

type CachedTemplate = z.infer<typeof templateCacheInventorySchema>["templates"][number];

function asObject(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function TemplateCacheUnavailable() {
  return (
    <p className="text-sm leading-6 text-slate-600">
      Run a model-generated or backend-authored template prompt to inspect its latest
      source and hydration result.
    </p>
  );
}

function CacheInventoryView({
  templates,
  error,
}: {
  templates: CachedTemplate[] | undefined;
  error: string | undefined;
}) {
  if (error) {
    return (
      <p role="alert" className="text-sm text-rose-700">
        {error}
      </p>
    );
  }
  if (!templates) {
    return (
      <p role="status" className="text-sm text-slate-500">
        Loading backend template cache…
      </p>
    );
  }
  if (templates.length === 0) {
    return <p className="text-sm text-slate-500">No templates are cached.</p>;
  }

  return (
    <div>
      <p className="mb-2 text-sm text-slate-600">
        Compiled structures currently held by the backend. Source text and hydrated
        values are not included.
      </p>
      <ul className="space-y-3">
        {templates.map((template) => (
          <li
            key={`${template.template_id}:${template.cache_key.surface_id}`}
            className="rounded-lg border border-slate-200 p-3"
          >
            <h3 className="font-mono text-sm font-medium text-slate-900">
              {template.template_id}
            </h3>
            <p className="mb-2 mt-1 text-xs text-slate-500">
              {template.source_type} · cached
            </p>
            <JsonPreview
              value={{
                cache_key: template.cache_key,
                component_ids: template.component_ids,
                required_data_paths: template.required_data_paths,
                source_available: template.source_available,
                cache_hits: template.cache_hits,
                cache_misses: template.cache_misses,
                compiler_invocations: template.compiler_invocations,
                designer_invocations: template.designer_invocations,
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function TemplateStructureView({
  templateCache,
}: {
  templateCache: Record<string, unknown> | undefined;
}) {
  if (!templateCache) {
    return <TemplateCacheUnavailable />;
  }

  const templateStructure = asObject(templateCache.template_structure);

  return (
    <div>
      <p className="mb-2 text-sm text-slate-700">
        {String(templateCache.source_type ?? "Template")} template
        {templateCache.template_id
          ? ` (${String(templateCache.template_id)})`
          : ""}:{" "}
        {String(templateStructure?.status ?? "unavailable")}. A cache hit means this
        compiled structure was reused.
      </p>
      <JsonPreview value={templateStructure ?? {}} />
    </div>
  );
}

function FreshDataView({
  templateCache,
}: {
  templateCache: Record<string, unknown> | undefined;
}) {
  if (!templateCache) {
    return <TemplateCacheUnavailable />;
  }

  const freshHydration = asObject(templateCache.fresh_hydration);

  return (
    <div>
      <p className="mb-2 text-sm text-slate-700">
        Artifact provenance and hydration data for the current run. These values are
        supplied to the cached structure and are not cached.
      </p>
      <JsonPreview
        value={{
          source_artifact: templateCache.source_artifact,
          ...freshHydration,
        }}
      />
    </div>
  );
}

function CacheDetailsView({
  templateCache,
}: {
  templateCache: Record<string, unknown> | undefined;
}) {
  if (!templateCache) {
    return <TemplateCacheUnavailable />;
  }

  return (
    <JsonPreview
      value={{
        designer_invocations: templateCache.designer_invocations,
        compiler_invocations: templateCache.compiler_invocations,
        cache_hits: templateCache.cache_hits,
        cache_misses: templateCache.cache_misses,
        cached_entity_data: templateCache.cached_entity_data,
      }}
    />
  );
}

export function TemplateCacheDiagnostics({ messages }: { messages: Message[] }) {
  const templateCache = asObject(getLatestA2UIToolResult(messages)?.template_cache);
  const inventoryRefreshKey = JSON.stringify(templateCache ?? {});
  const [cachedTemplates, setCachedTemplates] = useState<CachedTemplate[]>();
  const [inventoryError, setInventoryError] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();

    async function loadCacheInventory() {
      setCachedTemplates(undefined);
      setInventoryError(undefined);

      try {
        const payload = await fetchJsonResponse<unknown>(
          "/api/inspector/template-cache",
          { cache: "no-store", signal: controller.signal },
          "Backend template cache is unavailable.",
        );

        const parsed = templateCacheInventorySchema.safeParse(payload);
        if (!parsed.success) {
          throw new Error("Backend returned an invalid template cache inventory.");
        }

        setCachedTemplates(parsed.data.templates);
      } catch (error) {
        if (!controller.signal.aborted) {
          setInventoryError(
            error instanceof Error
              ? error.message
              : "Could not load the backend template cache.",
          );
        }
      }
    }

    void loadCacheInventory();
    return () => controller.abort();
  }, [inventoryRefreshKey]);

  return (
    <ProbeTabs
      idPrefix="template-cache-diagnostics"
      label="Template cache views"
      mountActiveOnly
      tabs={[
        {
          id: "generated-card",
          label: "Generated card",
          content: <GeneratedSurfacePreview messages={messages} />,
        },
        {
          id: "cache-inventory",
          label: "Cache inventory",
          content: (
            <CacheInventoryView templates={cachedTemplates} error={inventoryError} />
          ),
        },
        {
          id: "template-structure",
          label: "Template structure",
          content: <TemplateStructureView templateCache={templateCache} />,
        },
        {
          id: "fresh-data",
          label: "Fresh data",
          content: <FreshDataView templateCache={templateCache} />,
        },
        {
          id: "cache-details",
          label: "Cache details",
          content: <CacheDetailsView templateCache={templateCache} />,
        },
      ]}
    />
  );
}

export function TemplateCacheDiagnosticsTab() {
  const { agent } = useAgent();
  return <TemplateCacheDiagnostics messages={agent.messages} />;
}
