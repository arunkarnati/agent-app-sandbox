"use client";

import { useMemo, useRef, useState } from "react";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { compileA2UIExpress } from "@/lib/a2ui/compileExpress";
import {
  DEFAULT_EXPRESS_SOURCE,
  DEFAULT_SAMPLE_DATA,
  EXPRESS_EXAMPLES,
} from "@/lib/a2ui/expressExamples";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";

type DataModelState =
  | { data: Record<string, unknown>; paths: string[] }
  | { error: string; paths: [] };

type CompileResult = {
  source: string;
  sampleData: string;
  surfaceId: string;
  operations: A2UIOperation[];
};

function getDataModelState(source: string): DataModelState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch {
    return { error: "Data model must be valid JSON.", paths: [] };
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { error: "Data model must be a JSON object.", paths: [] };
  }

  const paths: string[] = [];
  function visit(value: unknown, parentPath: string) {
    if (typeof value !== "object" || value === null) return;

    for (const [key, child] of Object.entries(value)) {
      const pathSegment = key.replaceAll("~", "~0").replaceAll("/", "~1");
      const path = `${parentPath}/${pathSegment}`;
      paths.push(path);
      visit(child, path);
    }
  }

  visit(parsed, "");
  return { data: parsed as Record<string, unknown>, paths };
}

function getSourceBindings(source: string): string[] {
  return [...new Set(source.match(/\$\/[\w~./-]+/g) ?? [])].map((binding) =>
    binding.slice(1),
  );
}

export function A2UIExpressEditorPlaygroundSpace() {
  const [expressSource, setExpressSource] = useState(DEFAULT_EXPRESS_SOURCE);
  const [sampleData, setSampleData] = useState(DEFAULT_SAMPLE_DATA);
  const [result, setResult] = useState<CompileResult>();
  const [compileError, setCompileError] = useState<string>();
  const [isCompiling, setIsCompiling] = useState(false);
  const sourceEditorRef = useRef<HTMLTextAreaElement>(null);
  const dataModelState = useMemo(() => getDataModelState(sampleData), [sampleData]);
  const bindings = useMemo(() => getSourceBindings(expressSource), [expressSource]);
  const availablePaths: string[] =
    "error" in dataModelState ? [] : dataModelState.paths;
  const unavailableBindings = bindings.filter(
    (binding) => availablePaths.length > 0 && !availablePaths.includes(binding),
  );
  const previewIsCurrent =
    result?.source === expressSource && result.sampleData === sampleData;

  async function compile() {
    if ("error" in dataModelState) return;

    setCompileError(undefined);
    setIsCompiling(true);
    try {
      const compiled = await compileA2UIExpress({
        expressSource,
        sampleData: dataModelState.data,
      });
      setResult({
        source: expressSource,
        sampleData,
        surfaceId: compiled.surfaceId,
        operations: compiled.operations,
      });
    } catch (error) {
      setCompileError(
        error instanceof Error ? error.message : "Could not compile A2UI Express.",
      );
    } finally {
      setIsCompiling(false);
    }
  }

  function insertBinding(path: string) {
    const editor = sourceEditorRef.current;
    const start = editor?.selectionStart ?? expressSource.length;
    const end = editor?.selectionEnd ?? start;
    const binding = `$${path}`;
    setExpressSource(
      expressSource.slice(0, start) + binding + expressSource.slice(end),
    );
    requestAnimationFrame(() => {
      editor?.focus();
      editor?.setSelectionRange(start + binding.length, start + binding.length);
    });
  }

  function loadExample(exampleId: string) {
    const example = EXPRESS_EXAMPLES.find(({ id }) => id === exampleId);
    if (!example) return;
    setExpressSource(example.source);
    setSampleData(example.sampleData);
    setCompileError(undefined);
  }

  return (
    <section aria-labelledby="a2ui-express-editor-title" className="space-y-4">
      <header>
        <h2 id="a2ui-express-editor-title" className="text-xl font-semibold">
          A2UI Express editor
        </h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Edit Express structure and its JSON data model, then compile to preview the
          surface. Compilation runs in the browser and does not call a service or model.
        </p>
      </header>

      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <label className="grid min-w-64 gap-1 text-sm font-medium text-slate-700">
          Starter example
          <select
            defaultValue={EXPRESS_EXAMPLES[0].id}
            onChange={(event) => loadExample(event.currentTarget.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            {EXPRESS_EXAMPLES.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={isCompiling || "error" in dataModelState}
          onClick={compile}
          className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:cursor-wait disabled:opacity-60"
        >
          {isCompiling ? "Compiling…" : "Compile and preview"}
        </button>
      </div>

      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <section aria-labelledby="express-source-title">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h3 id="express-source-title" className="text-sm font-semibold">
                Express source
              </h3>
              <span className="text-xs text-slate-500">
                Bind values with paths from the data model.
              </span>
            </div>
            <textarea
              ref={sourceEditorRef}
              aria-label="A2UI Express source"
              value={expressSource}
              onChange={(event) => setExpressSource(event.currentTarget.value)}
              spellCheck={false}
              className="min-h-[22rem] w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            />
            <div className="mt-2 rounded-lg border border-slate-200 bg-white p-3">
              <h4 className="text-xs font-semibold text-slate-700">
                Available data bindings
              </h4>
              {"error" in dataModelState ? (
                <p className="mt-1 text-xs text-slate-500">
                  Fix the data model JSON to list its paths.
                </p>
              ) : null}
              {!("error" in dataModelState) && dataModelState.paths.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {dataModelState.paths.map((path) => (
                    <li key={path}>
                      <button
                        type="button"
                        aria-label={`Insert $${path} at cursor`}
                        onClick={() => insertBinding(path)}
                        className="rounded-md bg-indigo-50 px-2 py-1 font-mono text-xs text-indigo-800 hover:bg-indigo-100"
                      >
                        ${path}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {!("error" in dataModelState) && dataModelState.paths.length === 0 ? (
                <p className="mt-1 text-xs text-slate-500">
                  Add values to the data model to make binding paths available.
                </p>
              ) : null}
              {unavailableBindings.length > 0 ? (
                <p role="status" className="mt-2 text-xs text-amber-800">
                  Source paths missing from the data model:{" "}
                  {unavailableBindings.map((path) => `$${path}`).join(", ")}
                </p>
              ) : null}
            </div>
          </section>

          <section aria-labelledby="data-model-title">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h3 id="data-model-title" className="text-sm font-semibold">
                Component data model
              </h3>
              <span className="text-xs text-slate-500">
                JSON values used by the Express bindings.
              </span>
            </div>
            <textarea
              aria-label="Component data model JSON"
              value={sampleData}
              onChange={(event) => setSampleData(event.currentTarget.value)}
              spellCheck={false}
              aria-invalid={"error" in dataModelState}
              className="min-h-52 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            />
            {"error" in dataModelState ? (
              <p role="alert" className="mt-2 text-sm text-rose-700">
                {dataModelState.error}
              </p>
            ) : null}
          </section>

          {compileError ? (
            <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
              {compileError}
            </p>
          ) : null}
        </div>

        <section aria-labelledby="express-surface-preview-title" className="min-w-0">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="express-surface-preview-title" className="text-sm font-semibold">
              Surface preview
            </h3>
            {result ? (
              <span className="text-xs text-slate-500">
                {previewIsCurrent ? "Current edits" : "Last successful compile"}
              </span>
            ) : null}
          </div>
          {result ? (
            <>
              <GeneratedSurfacePreview
                operations={result.operations}
                surfaceId={result.surfaceId}
              />
              <details className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
                <summary className="cursor-pointer text-sm font-medium text-slate-700">
                  Compiled A2UI operations
                </summary>
                <div className="mt-3">
                  <JsonPreview value={result.operations} />
                </div>
              </details>
            </>
          ) : (
            <div className="flex min-h-[320px] items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
              Compile the starter source to render its A2UI surface here.
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
