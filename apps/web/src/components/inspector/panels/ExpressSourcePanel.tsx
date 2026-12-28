import { useEffect, useState } from "react";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import { z } from "zod";
import type { InspectorPanelProps } from "../types";
import { downloadBlob } from "@/lib/browser/downloadBlob";
import {
  getExpressSourceResults,
  type A2UIExpressSourceResult,
  type A2UIExpressSourceType,
} from "@/lib/a2ui/a2uiMessages";
import { ResponsiveComparison } from "@/components/layout/ResponsiveComparison";

const expressSourceContentType = "text/plain;charset=utf-8";

const sourceTypeLabels: Record<A2UIExpressSourceType, string> = {
  authored: "Backend-authored",
  generated: "Model-generated",
};
const authoredTemplateSourcesSchema = z.object({
  templates: z.array(
    z.object({
      template_id: z.string(),
      source_type: z.literal("authored"),
      express_source: z.string(),
    }),
  ),
});

function getSourceFileName(source: A2UIExpressSourceResult) {
  const safeTemplateId = source.templateId
    ?.toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!safeTemplateId) {
    return `a2ui-express-source.${source.sourceType}.a2ui`;
  }

  const templateKey = safeTemplateId.startsWith(`${source.sourceType}-`)
    ? safeTemplateId.slice(source.sourceType.length + 1)
    : safeTemplateId;

  return `a2ui-template-${source.sourceType}-${templateKey}.a2ui`;
}

function downloadSource(source: A2UIExpressSourceResult) {
  downloadBlob(
    new Blob([source.expressSource], { type: expressSourceContentType }),
    getSourceFileName(source),
  );
}

type ExpressSourcePaneProps = {
  sources: A2UIExpressSourceResult[];
  sourceType: A2UIExpressSourceType;
  loading?: boolean;
  error?: string;
};

function getLatestSourcePerTemplate(sources: A2UIExpressSourceResult[]) {
  const seenTemplates = new Set<string>();

  return sources.toReversed().filter((source) => {
    const templateKey = source.templateId ?? source.expressSource;
    if (seenTemplates.has(templateKey)) {
      return false;
    }

    seenTemplates.add(templateKey);
    return true;
  });
}

function ExpressSourcePane({
  sources,
  sourceType,
  loading = false,
  error,
}: ExpressSourcePaneProps) {
  const [selectedSourceId, setSelectedSourceId] = useState<string>();
  const source =
    sources.find((candidate) => candidate.sourceId === selectedSourceId) ?? sources[0];
  const sourceTypeLabel = sourceTypeLabels[sourceType];

  return (
    <section
      aria-label={`${sourceTypeLabel} Express source`}
      className="min-w-0 overflow-hidden rounded-lg border border-slate-200"
    >
      <header className="flex min-w-0 items-start justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
        <div className="min-w-0">
          <h4 className="text-xs font-semibold text-slate-800">
            {sourceTypeLabel} source
          </h4>
          {sources.length > 1 ? (
            <label className="mt-1 flex min-w-0 items-center gap-1 text-xs text-slate-500">
              <span className="shrink-0">Template</span>
              <select
                aria-label={`Choose ${sourceTypeLabel.toLowerCase()} template`}
                className="min-w-0 max-w-full truncate rounded border border-slate-300 bg-white px-1 py-0.5 text-slate-700"
                value={source?.sourceId ?? ""}
                onChange={(event) => setSelectedSourceId(event.target.value)}
              >
                {sources.map((option) => (
                  <option key={option.sourceId} value={option.sourceId}>
                    {option.templateId ?? "Direct Express source"}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p
              className="truncate text-xs text-slate-500"
              title={source?.templateId ?? "Direct Express source"}
            >
              {source?.templateId ?? "Direct Express source"}
            </p>
          )}
        </div>
        {source ? (
          <button
            type="button"
            aria-label={`Download ${sourceTypeLabel.toLowerCase()} Express source`}
            className="shrink-0 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            onClick={() => downloadSource(source)}
          >
            Download
          </button>
        ) : null}
      </header>
      {error ? (
        <p
          role="alert"
          className="border-b border-amber-200 bg-amber-50 p-2 text-xs text-amber-900"
        >
          {error}
        </p>
      ) : null}
      {source && (
        <pre className="max-w-full overflow-x-auto whitespace-pre bg-slate-950 p-3 text-left text-xs leading-5 text-slate-100 @md:max-h-96 @md:overflow-auto">
          {source.expressSource}
        </pre>
      )}
      {!source && loading && (
        <p role="status" className="p-3 text-xs text-slate-500">
          Loading backend-authored templates…
        </p>
      )}
      {!source && !loading && (
        <p className="p-3 text-xs leading-5 text-slate-600">
          No {sourceTypeLabel.toLowerCase()} source yet. Run a matching template prompt
          to compare it here.
        </p>
      )}
    </section>
  );
}

export function ExpressSourcePanel({ messages }: InspectorPanelProps) {
  const [backendAuthoredSources, setBackendAuthoredSources] = useState<
    A2UIExpressSourceResult[]
  >([]);
  const [authoredSourcesLoading, setAuthoredSourcesLoading] = useState(true);
  const [authoredSourcesError, setAuthoredSourcesError] = useState<string>();
  const sources = getExpressSourceResults(messages);
  const authoredSources = getLatestSourcePerTemplate(
    backendAuthoredSources.concat(
      sources.filter((source) => source.sourceType === "authored"),
    ),
  );
  const generatedSources = getLatestSourcePerTemplate(
    sources.filter((source) => source.sourceType === "generated"),
  );

  useEffect(() => {
    const controller = new AbortController();

    async function loadAuthoredSources() {
      try {
        const payload = await fetchJsonResponse<unknown>(
          "/api/inspector/authored-template-sources",
          { cache: "no-store", signal: controller.signal },
          "Backend-authored template sources are unavailable.",
        );

        const parsed = authoredTemplateSourcesSchema.safeParse(payload);
        if (!parsed.success) {
          throw new Error("Backend returned an invalid authored template inventory.");
        }

        setBackendAuthoredSources(
          parsed.data.templates.map((template) => ({
            sourceId: `backend:${template.template_id}`,
            expressSource: template.express_source,
            sourceType: template.source_type,
            templateId: template.template_id,
          })),
        );
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setAuthoredSourcesError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load backend-authored templates.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setAuthoredSourcesLoading(false);
        }
      }
    }

    void loadAuthoredSources();
    return () => controller.abort();
  }, []);

  return (
    <ResponsiveComparison
      first={
        <ExpressSourcePane
          sources={authoredSources}
          sourceType="authored"
          loading={authoredSourcesLoading}
          error={authoredSourcesError}
        />
      }
      second={<ExpressSourcePane sources={generatedSources} sourceType="generated" />}
    />
  );
}
