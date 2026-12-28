import { useState } from "react";
import { createCatalogRenderPrompt } from "@/lib/a2ui/catalogRenderPrompt";

type SchemaRecord = Record<string, unknown>;

export type CatalogSchemaEntry = SchemaRecord & {
  description?: string;
};

type CatalogProperty = {
  name: string;
  schema: SchemaRecord;
  required: boolean;
};

export function CatalogEntryDetails({
  definition,
  kind,
  componentName,
  isReady,
  isRunning,
  onRunPrompt,
}: {
  definition: CatalogSchemaEntry;
  kind: "component" | "function";
  componentName: string;
  isReady: boolean;
  isRunning: boolean;
  onRunPrompt?: (prompt: string) => Promise<void>;
}) {
  const [runError, setRunError] = useState<string>();
  const argumentSchema = getRecord(getRecord(definition.properties)?.args);
  const propertySchema = kind === "function" ? argumentSchema : definition;
  const requiredProperties = new Set(getStringArray(propertySchema?.required));
  const properties = Object.entries(getRecord(propertySchema?.properties) ?? {})
    .filter(([name]) => name !== "component" && name !== "@call")
    .map(([name, value]) => ({
      name,
      schema: getRecord(value) ?? {},
      required: requiredProperties.has(name),
    }));
  const returnType = getString(definition.returnType);
  const prompt = createCatalogRenderPrompt({
    componentName,
    description: definition.description,
    schema: definition,
  });

  async function renderExample() {
    if (!onRunPrompt || !isReady || isRunning) return;
    setRunError(undefined);
    try {
      await onRunPrompt(prompt);
    } catch (error) {
      setRunError(
        error instanceof Error ? error.message : "Could not start the render example.",
      );
    }
  }

  return (
    <div className="space-y-3 border-t border-slate-200 p-3">
      {definition.description ? (
        <p className="text-xs leading-5 text-slate-600">{definition.description}</p>
      ) : null}
      {kind === "function" && returnType ? (
        <p className="text-xs text-slate-600">
          Returns <code className="rounded bg-slate-100 px-1 py-0.5">{returnType}</code>
        </p>
      ) : null}

      {kind === "component" ? (
        <section className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-3">
          <p className="text-xs font-medium text-slate-800">Synthetic render example</p>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            Ask the active agent to render this component with synthetic content. Its
            response opens in chat for inspection.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!onRunPrompt || !isReady || isRunning}
              onClick={() => void renderExample()}
              className="rounded-md bg-indigo-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {isRunning ? "Agent is running…" : "Run example in chat"}
            </button>
            {!isReady ? (
              <span className="text-xs text-slate-500">Waiting for the agent</span>
            ) : null}
            {runError ? (
              <span role="alert" className="text-xs text-rose-700">
                {runError}
              </span>
            ) : null}
          </div>
          <details className="mt-2">
            <summary className="w-fit cursor-pointer text-xs text-indigo-800 underline decoration-indigo-300 underline-offset-2 focus-visible:outline-2 focus-visible:outline-indigo-600">
              View synthetic prompt
            </summary>
            <pre className="mt-2 whitespace-pre-wrap rounded-md bg-white p-2 text-xs leading-5 text-slate-700">
              {prompt}
            </pre>
          </details>
        </section>
      ) : null}

      {properties.length > 0 ? (
        <section aria-label={kind === "function" ? "Arguments" : "Properties"}>
          <h5 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {kind === "function" ? "Arguments" : "Properties"}
          </h5>
          <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {properties.map((property) => (
              <PropertyRow key={property.name} property={property} />
            ))}
          </dl>
        </section>
      ) : (
        <p className="text-xs text-slate-500">No properties are declared.</p>
      )}

      <details className="rounded-md border border-slate-200 bg-slate-50">
        <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600">
          View raw schema
        </summary>
        <pre className="max-h-80 overflow-auto border-t border-slate-200 bg-slate-950 p-3 text-[11px] leading-5 text-slate-100">
          <code>{JSON.stringify(definition, null, 2)}</code>
        </pre>
      </details>
    </div>
  );
}

function PropertyRow({ property }: { property: CatalogProperty }) {
  const description = getString(property.schema.description);
  const defaultValue = property.schema.default;
  const choices = getSchemaChoices(property.schema);

  return (
    <div className="grid gap-1 px-3 py-2 sm:grid-cols-[minmax(7rem,0.8fr)_minmax(0,1.2fr)] sm:gap-3">
      <dt className="min-w-0">
        <span className="break-all font-mono text-xs font-medium text-slate-900">
          {property.name}
        </span>
        <span
          className={`ml-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
            property.required
              ? "bg-indigo-50 text-indigo-800"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          {property.required ? "Required" : "Optional"}
        </span>
        <span className="mt-1 block break-words font-mono text-[11px] text-slate-500">
          {getSchemaTypeLabel(property.schema)}
        </span>
      </dt>
      <dd className="min-w-0 text-xs leading-5 text-slate-600">
        {description ? <p>{description}</p> : null}
        {defaultValue !== undefined ? (
          <p className="mt-1">
            Default: <code className="break-all">{JSON.stringify(defaultValue)}</code>
          </p>
        ) : null}
        {choices.length > 0 ? (
          <details className="mt-1">
            <summary className="w-fit cursor-pointer text-indigo-700 underline decoration-indigo-300 underline-offset-2 focus-visible:outline-2 focus-visible:outline-indigo-600">
              {choices.length} allowed {choices.length === 1 ? "value" : "values"}
            </summary>
            <ul className="mt-1 flex flex-wrap gap-1">
              {choices.map((choice, index) => (
                <li
                  key={`${choice}-${index}`}
                  className="max-w-full break-all rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]"
                >
                  {choice}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </dd>
    </div>
  );
}

function getSchemaTypeLabel(schema: SchemaRecord): string {
  const reference = getString(schema.$ref);
  if (reference) return reference.split(/[/#]/).filter(Boolean).at(-1) ?? "reference";

  const type = getString(schema.type);
  if (type) return type;

  const types = getStringArray(schema.type);
  if (types.length > 0) return types.join(" | ");

  const alternatives = getRecordArray(schema.oneOf ?? schema.anyOf)
    .map((alternative) => getSchemaTypeLabel(alternative))
    .filter((type, index, allTypes) => allTypes.indexOf(type) === index);
  if (alternatives.length > 0) return alternatives.join(" | ");

  if (schema.const !== undefined) return `constant: ${String(schema.const)}`;
  if (getRecord(schema.properties)) return "object";
  return "schema";
}

function getSchemaChoices(schema: SchemaRecord): string[] {
  const choices = getStringArray(schema.enum);
  if (choices.length > 0) return choices;

  return getRecordArray(schema.oneOf)
    .flatMap((alternative) => getStringArray(alternative.enum))
    .filter((choice, index, allChoices) => allChoices.indexOf(choice) === index);
}

function getRecord(value: unknown): SchemaRecord | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as SchemaRecord)
    : undefined;
}

function getRecordArray(value: unknown): SchemaRecord[] {
  return Array.isArray(value)
    ? value
        .map(getRecord)
        .filter((record): record is SchemaRecord => record !== undefined)
    : [];
}

function getString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function getStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}
