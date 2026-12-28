import { useState } from "react";
import type { FormEvent } from "react";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { compileA2UIExpress } from "@/lib/a2ui/compileExpress";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import { DeveloperToolHeading } from "./DeveloperToolHeading";
import { CatalogSchemaInput } from "./CatalogSchemaInput";
import { parseOptionalCatalogSchema } from "./catalogSchema";

export function CompileExpressTool({
  expressSource,
  onExpressSourceChange,
  sampleData,
  onSampleDataChange,
  catalogSchema,
  onCatalogSchemaChange,
  onCompiled,
}: {
  expressSource: string;
  onExpressSourceChange: (value: string) => void;
  sampleData: string;
  onSampleDataChange: (value: string) => void;
  catalogSchema: string;
  onCatalogSchemaChange: (value: string) => void;
  onCompiled: (operations: A2UIOperation[]) => void;
}) {
  const [result, setResult] = useState<{
    surfaceId: string;
    operations: A2UIOperation[];
    usesCustomCatalog: boolean;
  }>();
  const [error, setError] = useState<string>();
  const [isCompiling, setIsCompiling] = useState(false);

  async function compileExpress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);

    let parsedSampleData: unknown;
    let parsedCatalog: Record<string, unknown> | undefined;
    try {
      parsedSampleData = JSON.parse(sampleData);
    } catch {
      setError("Sample data must be valid JSON.");
      return;
    }
    if (
      typeof parsedSampleData !== "object" ||
      parsedSampleData === null ||
      Array.isArray(parsedSampleData)
    ) {
      setError("Sample data must be a JSON object.");
      return;
    }
    try {
      parsedCatalog = parseOptionalCatalogSchema(catalogSchema);
    } catch (catalogError) {
      setError(
        catalogError instanceof Error
          ? catalogError.message
          : "Catalog must be valid JSON.",
      );
      return;
    }

    setIsCompiling(true);
    try {
      const compiled = await compileA2UIExpress({
        expressSource,
        sampleData: parsedSampleData as Record<string, unknown>,
        catalogSchema: parsedCatalog,
      });
      const nextResult = {
        surfaceId: compiled.surfaceId,
        operations: compiled.operations,
        usesCustomCatalog: parsedCatalog !== undefined,
      };
      setResult(nextResult);
      onCompiled(nextResult.operations);
    } catch (compileError) {
      setError(
        compileError instanceof Error
          ? compileError.message
          : "Could not compile A2UI Express.",
      );
    } finally {
      setIsCompiling(false);
    }
  }

  return (
    <div className="space-y-4">
      <DeveloperToolHeading
        title="Compile A2UI Express"
        description="Compile a v1.0 surface and bind sample data in the browser. Optionally provide a custom catalog; compilation does not call a service or model."
      />

      <form className="space-y-3" onSubmit={compileExpress}>
        <div className="grid gap-3 lg:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            A2UI Express source
            <textarea
              required
              value={expressSource}
              onChange={(event) => onExpressSourceChange(event.target.value)}
              spellCheck={false}
              className="mt-1 min-h-40 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Sample data (JSON)
            <textarea
              required
              value={sampleData}
              onChange={(event) => onSampleDataChange(event.target.value)}
              spellCheck={false}
              className="mt-1 min-h-40 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            />
          </label>
        </div>

        <CatalogSchemaInput value={catalogSchema} onChange={onCatalogSchemaChange} />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={isCompiling}
            className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:cursor-wait disabled:opacity-60"
          >
            {isCompiling ? "Compiling…" : "Compile and preview"}
          </button>
          {error ? (
            <p role="alert" className="text-sm text-rose-700">
              {error}
            </p>
          ) : null}
        </div>
      </form>

      {result && (
        <section className="space-y-3" aria-label="Compiled A2UI snapshot">
          <h4 className="text-sm font-semibold text-slate-900">Rendered snapshot</h4>
          {result.usesCustomCatalog ? (
            <p className="text-sm text-slate-600">
              Compilation used the supplied catalog. The sandbox preview only registers
              BasicCatalog components, so inspect the compiled messages below or
              validate them with the same catalog.
            </p>
          ) : (
            <GeneratedSurfacePreview
              operations={result.operations}
              surfaceId={result.surfaceId}
            />
          )}
          <details className="rounded-lg border border-slate-200">
            <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-700">
              Compiled A2UI messages
            </summary>
            <div className="p-2">
              <JsonPreview value={result.operations} />
            </div>
          </details>
        </section>
      )}
    </div>
  );
}
