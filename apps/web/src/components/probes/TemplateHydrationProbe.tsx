"use client";

import { useAgent, useRenderTool } from "@copilotkit/react-core/v2";
import { useState } from "react";
import { z } from "zod";
import type { Message } from "@ag-ui/client";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import { SaleListingTemplateLauncher } from "@/components/probes/SaleListingTemplateLauncher";
import { getLatestA2UIToolResult } from "@/lib/a2ui/a2uiMessages";

type ParentLayout = "flex" | "grid";
type PreviewWidth = "narrow" | "wide";

const parentLayouts: ParentLayout[] = ["flex", "grid"];
const previewWidths: PreviewWidth[] = ["narrow", "wide"];

type TemplateSource = "generated" | "authored";

function getLatestTurnMessages(messages: Message[]): Message[] {
  const latestUserMessageIndex = messages.findLastIndex(
    (message) => message.role === "user",
  );

  return latestUserMessageIndex === -1 ? [] : messages.slice(latestUserMessageIndex);
}

function getTemplateSource(value: unknown): TemplateSource | undefined {
  if (typeof value !== "object" || value === null || !("template_cache" in value)) {
    return;
  }

  const cache = value.template_cache;
  if (typeof cache !== "object" || cache === null || !("source_type" in cache)) {
    return;
  }

  return cache.source_type === "generated" || cache.source_type === "authored"
    ? cache.source_type
    : undefined;
}

function SourceLabel({ source }: { source: TemplateSource }) {
  const label = source === "generated" ? "Model-generated" : "Backend-authored";

  return (
    <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-medium text-indigo-900">
      {label} template
    </span>
  );
}

export function TemplateHydrationProbe() {
  const { agent } = useAgent();
  const latestTurnMessages = getLatestTurnMessages(agent.messages);
  const templateSource = getTemplateSource(getLatestA2UIToolResult(latestTurnMessages));
  const [parentLayout, setParentLayout] = useState<ParentLayout>("flex");
  const [previewWidth, setPreviewWidth] = useState<PreviewWidth>("wide");
  const parentLayoutClasses =
    parentLayout === "flex" ? "flex justify-start" : "grid grid-cols-1";

  // This route owns the compact chat row for its backend-only template tool.
  useRenderTool(
    {
      name: "render_cached_template",
      parameters: z.object({
        template_key: z.string(),
        template_description: z.string(),
        artifact_id: z.string(),
        record_id: z.string(),
      }),
      render: ({ status, parameters }) => (
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <SourceLabel source="generated" />
          <span>
            {status === "complete"
              ? `Loaded ${parameters.record_id} with ${parameters.template_key}.`
              : `Preparing ${parameters.record_id} with ${parameters.template_key}…`}
          </span>
        </div>
      ),
    },
    [],
  );
  useRenderTool(
    {
      name: "render_authored_template",
      parameters: z.object({
        artifact_id: z.string(),
        record_id: z.string(),
      }),
      render: ({ status, parameters }) => (
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <SourceLabel source="authored" />
          <span>
            {status === "complete"
              ? `Loaded ${parameters.record_id} with the authored template.`
              : `Preparing ${parameters.record_id} with the authored template…`}
          </span>
        </div>
      ),
    },
    [],
  );

  return (
    <section
      aria-labelledby="template-hydration-title"
      className="flex h-full min-h-0 flex-col"
    >
      <header className="shrink-0 border-b border-slate-200 pb-4">
        <h1 id="template-hydration-title" className="text-2xl font-semibold">
          Reuse a cached template with fresh data
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Generated and backend-authored template structures live in the Agent API
          process cache. Each run loads fresh record data; restarting the Agent API
          clears these cache entries.
        </p>
      </header>

      <SaleListingTemplateLauncher />

      <fieldset className="mt-3 flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2">
        <legend className="sr-only">Responsive preview settings</legend>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Parent</span>
          {parentLayouts.map((layout) => (
            <button
              key={layout}
              type="button"
              aria-pressed={parentLayout === layout}
              className={`rounded-md px-2.5 py-1.5 text-xs capitalize ${
                parentLayout === layout
                  ? "bg-indigo-100 font-medium text-indigo-900"
                  : "text-slate-600 hover:bg-white"
              }`}
              onClick={() => setParentLayout(layout)}
            >
              {layout}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Container</span>
          {previewWidths.map((width) => (
            <button
              key={width}
              type="button"
              aria-pressed={previewWidth === width}
              className={`rounded-md px-2.5 py-1.5 text-xs capitalize ${
                previewWidth === width
                  ? "bg-indigo-100 font-medium text-indigo-900"
                  : "text-slate-600 hover:bg-white"
              }`}
              onClick={() => setPreviewWidth(width)}
            >
              {width}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          These controls resize the named surface container for layout inspection.
        </p>
      </fieldset>

      <div className="mb-3 mt-3 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Template surface preview
        </h2>
        {templateSource ? (
          <SourceLabel source={templateSource} />
        ) : (
          <span className="text-xs text-slate-500">No template run yet</span>
        )}
      </div>
      <div className={`min-h-0 flex-1 overflow-auto ${parentLayoutClasses}`}>
        {/* A named CSS container lets the same generated surface be inspected under flex and grid parents. */}
        <div
          className="[container-name:generatedSurface] [container-type:inline-size] min-w-0 max-w-full"
          style={{ width: previewWidth === "narrow" ? "22rem" : "100%" }}
        >
          <GeneratedSurfacePreview messages={latestTurnMessages} />
        </div>
      </div>
    </section>
  );
}
