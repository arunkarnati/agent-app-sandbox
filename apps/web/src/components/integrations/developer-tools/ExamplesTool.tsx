import { useState } from "react";
import { DeveloperToolHeading } from "./DeveloperToolHeading";
import { EXPRESS_EXAMPLES } from "@/lib/a2ui/expressExamples";

export function ExamplesTool({
  onUseExample,
}: {
  onUseExample: (source: string, sampleData: string) => void;
}) {
  const [selectedExampleId, setSelectedExampleId] = useState(EXPRESS_EXAMPLES[0].id);
  const selectedExample =
    EXPRESS_EXAMPLES.find((example) => example.id === selectedExampleId) ??
    EXPRESS_EXAMPLES[0];

  return (
    <div className="space-y-4">
      <DeveloperToolHeading
        title="A2UI examples"
        description="Browse small, synthetic A2UI Express patterns and load one into the compiler."
      />
      <label className="block text-sm font-medium text-slate-700">
        Example pattern
        <select
          value={selectedExample.id}
          onChange={(event) => setSelectedExampleId(event.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        >
          {EXPRESS_EXAMPLES.map((example) => (
            <option key={example.id} value={example.id}>
              {example.title}
            </option>
          ))}
        </select>
      </label>
      <section className="rounded-lg border border-slate-200 p-3">
        <h5 className="text-sm font-semibold text-slate-900">
          {selectedExample.title}
        </h5>
        <p className="mt-1 text-sm text-slate-600">{selectedExample.summary}</p>
        <details className="mt-3 rounded-lg border border-slate-200">
          <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-700">
            Express source
          </summary>
          <pre className="overflow-auto bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100">
            {selectedExample.source}
          </pre>
        </details>
        <details className="mt-2 rounded-lg border border-slate-200">
          <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-700">
            Sample data
          </summary>
          <pre className="overflow-auto bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100">
            {selectedExample.sampleData}
          </pre>
        </details>
      </section>
      <button
        type="button"
        onClick={() => onUseExample(selectedExample.source, selectedExample.sampleData)}
        className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800"
      >
        Load example in Express compiler
      </button>
    </div>
  );
}
