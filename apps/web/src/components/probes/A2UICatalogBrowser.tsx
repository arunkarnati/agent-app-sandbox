"use client";

import { useState } from "react";
import { basicCatalogV1 } from "@copilotkit/a2ui-renderer";
import { getProbeA2UICatalog } from "@/lib/a2ui/probeA2UICatalogs";
import { CatalogEntryDetails, type CatalogSchemaEntry } from "./CatalogEntryDetails";

type CatalogSchema = {
  protocolVersion?: string;
  catalogId?: string;
  components?: Record<string, CatalogSchemaEntry>;
  functions?: Record<string, CatalogSchemaEntry>;
};

const basicCatalogSchema = basicCatalogV1.toJson() as CatalogSchema;
const basicComponentNames = new Set(Object.keys(basicCatalogSchema.components ?? {}));
const basicFunctionNames = new Set(Object.keys(basicCatalogSchema.functions ?? {}));

export function A2UICatalogBrowser({
  probeId,
  isReady,
  isRunning,
  onRunPrompt,
}: {
  probeId: string;
  isReady: boolean;
  isRunning: boolean;
  onRunPrompt?: (prompt: string) => Promise<void>;
}) {
  const { catalog, description, rendererSource } = getProbeA2UICatalog(probeId);
  const schema = catalog.toJson() as CatalogSchema;
  const components = Object.entries(schema.components ?? {});
  const functions = Object.entries(schema.functions ?? {});
  const [search, setSearch] = useState("");
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const filterEntries = (entries: [string, CatalogSchemaEntry][]) =>
    entries.filter(([name, definition]) =>
      `${name} ${definition.description ?? ""} ${JSON.stringify(definition)}`
        .toLocaleLowerCase()
        .includes(normalizedSearch),
    );
  const filteredComponents = filterEntries(components);
  const filteredFunctions = filterEntries(functions);
  const basicComponents = filteredComponents.filter(([name]) =>
    basicComponentNames.has(name),
  );
  const probeComponents = filteredComponents.filter(
    ([name]) => !basicComponentNames.has(name),
  );
  const basicFunctions = filteredFunctions.filter(([name]) =>
    basicFunctionNames.has(name),
  );
  const probeFunctions = filteredFunctions.filter(
    ([name]) => !basicFunctionNames.has(name),
  );
  const basicComponentCount = components.filter(([name]) =>
    basicComponentNames.has(name),
  ).length;
  const probeComponentCount = components.length - basicComponentCount;
  const basicFunctionCount = functions.filter(([name]) =>
    basicFunctionNames.has(name),
  ).length;
  const probeFunctionCount = functions.length - basicFunctionCount;
  const probeCatalogId = schema.catalogId ?? catalog.id;

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800">
          Active A2UI catalog
        </p>
        <p className="mt-1 text-sm text-slate-700">{description}</p>
        <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-xs">
          <dt className="font-medium text-slate-600">Protocol</dt>
          <dd className="text-slate-800">
            A2UI {schema.protocolVersion ?? catalog.protocolVersion}
          </dd>
          <dt className="font-medium text-slate-600">Catalog ID</dt>
          <dd className="break-all font-mono text-slate-800">{probeCatalogId}</dd>
        </dl>
        <ul
          aria-label="Catalog entry counts"
          className="mt-3 flex flex-wrap gap-2 text-[11px]"
        >
          <li className="rounded-md border border-indigo-100 bg-white px-2 py-1 text-slate-700">
            {basicComponentCount} BasicCatalog components
          </li>
          {probeComponentCount > 0 ? (
            <li className="rounded-md border border-indigo-100 bg-white px-2 py-1 text-slate-700">
              {probeComponentCount} probe components
            </li>
          ) : null}
          {basicFunctionCount + probeFunctionCount > 0 ? (
            <li className="rounded-md border border-indigo-100 bg-white px-2 py-1 text-slate-700">
              {basicFunctionCount + probeFunctionCount} functions
            </li>
          ) : null}
        </ul>
      </section>
      <label className="block text-sm font-medium text-slate-700">
        Filter catalog entries
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Name, property, or description"
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 shadow-sm outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        />
      </label>

      <CatalogEntryList
        entries={basicComponents}
        heading="BasicCatalog components"
        isReady={isReady}
        isRunning={isRunning}
        kind="component"
        onRunPrompt={onRunPrompt}
        total={basicComponentCount}
      />
      <CatalogEntryList
        entries={probeComponents}
        heading="Probe custom components"
        isReady={isReady}
        isRunning={isRunning}
        kind="component"
        onRunPrompt={onRunPrompt}
        total={probeComponentCount}
      />
      {basicFunctionCount > 0 ? (
        <CatalogEntryList
          entries={basicFunctions}
          heading="BasicCatalog functions"
          isReady={isReady}
          isRunning={isRunning}
          kind="function"
          onRunPrompt={onRunPrompt}
          total={basicFunctionCount}
        />
      ) : null}
      {probeFunctionCount > 0 ? (
        <CatalogEntryList
          entries={probeFunctions}
          heading="Probe custom functions"
          isReady={isReady}
          isRunning={isRunning}
          kind="function"
          onRunPrompt={onRunPrompt}
          total={probeFunctionCount}
        />
      ) : null}
      {rendererSource ? (
        <p className="border-t border-slate-200 pt-3 text-xs leading-5 text-slate-600">
          Probe renderer source:{" "}
          <a
            href={rendererSource.href}
            target="_blank"
            rel="noreferrer"
            className="text-indigo-700 underline underline-offset-2 hover:text-indigo-900"
          >
            {rendererSource.label}
          </a>
        </p>
      ) : null}
    </div>
  );
}

function CatalogEntryList({
  entries,
  heading,
  isReady,
  isRunning,
  kind,
  onRunPrompt,
  total,
}: {
  entries: [string, CatalogSchemaEntry][];
  heading: string;
  isReady: boolean;
  isRunning: boolean;
  kind: "component" | "function";
  onRunPrompt?: (prompt: string) => Promise<void>;
  total: number;
}) {
  if (total === 0) return null;

  return (
    <section aria-label={heading} className="space-y-2">
      <h4 className="text-sm font-semibold text-slate-800">
        {heading}{" "}
        <span className="font-normal text-slate-500">
          ({entries.length === total ? total : `${entries.length} of ${total}`})
        </span>
      </h4>
      {entries.length === 0 ? (
        <p className="text-xs text-slate-500">
          No {heading.toLocaleLowerCase()} match that search.
        </p>
      ) : (
        <div className="space-y-2">
          {entries.map(([name, definition]) => (
            <details key={name} className="rounded-lg border border-slate-200 bg-white">
              <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600">
                {name}
              </summary>
              <CatalogEntryDetails
                componentName={name}
                definition={definition}
                isReady={isReady}
                isRunning={isRunning}
                kind={kind}
                onRunPrompt={onRunPrompt}
              />
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
