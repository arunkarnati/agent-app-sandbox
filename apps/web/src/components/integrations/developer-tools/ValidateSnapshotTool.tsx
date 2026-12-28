import { useState } from "react";
import { z } from "zod";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import { DEFAULT_SNAPSHOT_JSON } from "@/lib/a2ui/snapshotDefaults";
import {
  getA2UISurfaceId,
  parseSnapshotJson,
  stringifySnapshot,
} from "@/lib/a2ui/snapshotOperations";
import { CatalogSchemaInput } from "./CatalogSchemaInput";
import { DeveloperToolHeading } from "./DeveloperToolHeading";
import { postDeveloperTool } from "@/lib/client/postDeveloperTool";
import { parseOptionalCatalogSchema } from "./catalogSchema";

const validationResultSchema = z.object({
  valid: z.boolean(),
  errors: z.array(z.object({ path: z.string(), message: z.string() })),
  warnings: z.array(z.object({ path: z.string(), message: z.string() })),
  surface_ids: z.array(z.string()),
});

export function ValidateSnapshotTool({
  latestSnapshot,
  catalogSchema,
  onCatalogSchemaChange,
}: {
  latestSnapshot: string;
  catalogSchema: string;
  onCatalogSchemaChange: (value: string) => void;
}) {
  const [snapshot, setSnapshot] = useState(DEFAULT_SNAPSHOT_JSON);
  const [operations, setOperations] = useState<A2UIOperation[]>();
  const [usesCustomCatalog, setUsesCustomCatalog] = useState(false);
  const [isValid, setIsValid] = useState<boolean>();
  const [errors, setErrors] = useState<Array<{ path: string; message: string }>>([]);
  const [warnings, setWarnings] = useState<Array<{ path: string; message: string }>>(
    [],
  );
  const [error, setError] = useState<string>();
  const [isValidating, setIsValidating] = useState(false);

  async function validateSnapshot() {
    setError(undefined);
    let parsedOperations: A2UIOperation[];
    try {
      parsedOperations = parseSnapshotJson(snapshot);
    } catch (parseError) {
      setError(
        parseError instanceof Error ? parseError.message : "Invalid snapshot JSON.",
      );
      return;
    }

    let parsedCatalog: Record<string, unknown> | undefined;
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

    setIsValidating(true);
    try {
      const result = await postDeveloperTool(
        "/api/developer-tools/validate-a2ui-snapshot",
        {
          operations: parsedOperations,
          ...(parsedCatalog ? { catalog_schema: parsedCatalog } : {}),
        },
        validationResultSchema,
        "A2UI snapshot validation failed.",
      );
      setOperations(parsedOperations);
      setUsesCustomCatalog(parsedCatalog !== undefined);
      setIsValid(result.valid);
      setErrors(result.errors);
      setWarnings(result.warnings);
    } catch (validationError) {
      setError(
        validationError instanceof Error
          ? validationError.message
          : "Could not validate the A2UI snapshot.",
      );
    } finally {
      setIsValidating(false);
    }
  }

  const previewSurfaceId = operations ? getA2UISurfaceId(operations) : undefined;

  return (
    <div className="space-y-4">
      <DeveloperToolHeading
        title="Validate A2UI snapshot"
        description="Check v1.0 message shapes, catalog components, surface structure, and data bindings. Leave the optional catalog blank to use BasicCatalog."
      />
      <label className="block text-sm font-medium text-slate-700">
        Snapshot JSON
        <textarea
          value={snapshot}
          onChange={(event) => setSnapshot(event.target.value)}
          spellCheck={false}
          className="mt-1 min-h-48 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        />
      </label>
      <CatalogSchemaInput value={catalogSchema} onChange={onCatalogSchemaChange} />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setSnapshot(latestSnapshot)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Load latest compiled snapshot
        </button>
        <button
          type="button"
          disabled={isValidating}
          onClick={validateSnapshot}
          className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:cursor-wait disabled:opacity-60"
        >
          {isValidating ? "Validating…" : "Validate snapshot"}
        </button>
        {error ? (
          <p role="alert" className="text-sm text-rose-700">
            {error}
          </p>
        ) : null}
      </div>

      {isValid !== undefined && (
        <section
          aria-label="Snapshot validation results"
          className={`space-y-3 rounded-lg border p-3 ${
            isValid ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"
          }`}
        >
          <h4 className="text-sm font-semibold text-slate-900">
            {isValid ? "Snapshot is valid" : "Snapshot has errors"}
          </h4>
          {errors.map((item, index) => (
            <p key={`${item.path}:${index}`} className="text-sm text-rose-800">
              <code>{item.path || "snapshot"}</code>: {item.message}
            </p>
          ))}
          {warnings.map((item, index) => (
            <p key={`${item.path}:${index}`} className="text-sm text-amber-800">
              <code>{item.path}</code>: {item.message}
            </p>
          ))}
          {isValid && operations && previewSurfaceId && !usesCustomCatalog ? (
            <GeneratedSurfacePreview
              operations={operations}
              surfaceId={previewSurfaceId}
            />
          ) : null}
          {isValid && usesCustomCatalog ? (
            <p className="text-sm text-slate-600">
              Snapshot validation used the supplied catalog. The sandbox preview only
              registers BasicCatalog components.
            </p>
          ) : null}
          {operations ? (
            <button
              type="button"
              onClick={() => setSnapshot(stringifySnapshot(operations))}
              className="text-sm font-medium text-indigo-800 underline"
            >
              Format snapshot JSON
            </button>
          ) : null}
        </section>
      )}
    </div>
  );
}
