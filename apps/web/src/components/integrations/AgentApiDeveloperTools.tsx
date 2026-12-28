import { startTransition, useEffect, useState } from "react";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import {
  DEFAULT_EXPRESS_SOURCE,
  DEFAULT_SAMPLE_DATA,
} from "@/lib/a2ui/expressExamples";
import { STARTER_SNAPSHOT } from "@/lib/a2ui/snapshotDefaults";
import { stringifySnapshot } from "@/lib/a2ui/snapshotOperations";
import { consumeA2UIDeveloperToolHandoff } from "@/lib/a2ui/developerToolHandoff";
import type { A2UIDeveloperToolHandoff } from "@/lib/a2ui/developerToolHandoff";
import { OPEN_A2UI_DEVELOPER_TOOLS_EVENT } from "@/lib/a2ui/developerToolHandoff";
import { CompareSnapshotsTool } from "./developer-tools/CompareSnapshotsTool";
import { CompileExpressTool } from "./developer-tools/CompileExpressTool";
import { DecompileSnapshotTool } from "./developer-tools/DecompileSnapshotTool";
import { ExamplesTool } from "./developer-tools/ExamplesTool";
import { ValidateSnapshotTool } from "./developer-tools/ValidateSnapshotTool";
import { InspectPayloadTool } from "./developer-tools/InspectPayloadTool";

const DEVELOPER_TOOLS = [
  { id: "compile", label: "Compile Express" },
  { id: "validate", label: "Validate snapshot" },
  { id: "decompile", label: "Snapshot to Express" },
  { id: "compare", label: "Compare snapshots" },
  { id: "examples", label: "Examples" },
  { id: "payload", label: "Inspect payload" },
] as const;

type DeveloperToolId = (typeof DEVELOPER_TOOLS)[number]["id"];

export function AgentApiDeveloperTools() {
  const [selectedTool, setSelectedTool] = useState<DeveloperToolId | "">("");
  const [expressSource, setExpressSource] = useState(DEFAULT_EXPRESS_SOURCE);
  const [sampleData, setSampleData] = useState(DEFAULT_SAMPLE_DATA);
  const [catalogSchema, setCatalogSchema] = useState("");
  const [latestSnapshot, setLatestSnapshot] = useState(() =>
    stringifySnapshot(STARTER_SNAPSHOT),
  );
  const [preloadedSnapshot, setPreloadedSnapshot] = useState<string>();
  const [preloadedPayload, setPreloadedPayload] =
    useState<Extract<A2UIDeveloperToolHandoff, { kind: "tool-payload" }>>();
  const [preloadedSource, setPreloadedSource] = useState<string>();

  useEffect(() => {
    function loadHandoff() {
      const handoff = consumeA2UIDeveloperToolHandoff();
      if (!handoff) return;

      startTransition(() => {
        if (handoff.kind === "a2ui-snapshot") {
          const snapshot = stringifySnapshot(handoff.operations);
          setLatestSnapshot(snapshot);
          setPreloadedSnapshot(snapshot);
          setPreloadedSource(
            `activity ${handoff.activityId} · surface ${handoff.surfaceId} · catalog ${handoff.catalogId}`,
          );
          setSelectedTool("decompile");
          return;
        }

        setPreloadedPayload(handoff);
        setPreloadedSource(`tool ${handoff.toolName} · call ${handoff.toolCallId}`);
        setSelectedTool("payload");
      });
    }

    loadHandoff();
    window.addEventListener(OPEN_A2UI_DEVELOPER_TOOLS_EVENT, loadHandoff);
    return () =>
      window.removeEventListener(OPEN_A2UI_DEVELOPER_TOOLS_EVENT, loadHandoff);
  }, []);

  function applyExample(source: string, data: string) {
    setExpressSource(source);
    setSampleData(data);
    setSelectedTool("compile");
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <label className="block shrink-0 text-sm font-medium text-slate-700">
        Choose a developer tool
        <select
          value={selectedTool}
          onChange={(event) =>
            setSelectedTool(event.target.value as DeveloperToolId | "")
          }
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        >
          <option value="">Select a tool…</option>
          {DEVELOPER_TOOLS.map((tool) => (
            <option key={tool.id} value={tool.id}>
              {tool.label}
            </option>
          ))}
        </select>
      </label>

      {selectedTool ? (
        <p className="shrink-0 text-xs leading-5 text-slate-500">
          These utilities use synthetic data and do not call a model. Snapshot
          validation and decompilation use the local Agent API.
        </p>
      ) : (
        <p className="shrink-0 rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-600">
          Choose a tool to open its inputs and actions.
        </p>
      )}
      {preloadedSource ? (
        <p className="shrink-0 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm text-indigo-900">
          {preloadedSnapshot
            ? `Loaded A2UI snapshot from ${preloadedSource}. Review it before converting to Express.`
            : `Loaded payload from ${preloadedSource}.`}
        </p>
      ) : null}

      <section hidden={selectedTool !== "compile"} className="min-h-0 flex-1">
        <CompileExpressTool
          expressSource={expressSource}
          onExpressSourceChange={setExpressSource}
          sampleData={sampleData}
          onSampleDataChange={setSampleData}
          catalogSchema={catalogSchema}
          onCatalogSchemaChange={setCatalogSchema}
          onCompiled={(operations: A2UIOperation[]) =>
            setLatestSnapshot(stringifySnapshot(operations))
          }
        />
      </section>
      <section hidden={selectedTool !== "validate"} className="min-h-0 flex-1">
        <ValidateSnapshotTool
          latestSnapshot={latestSnapshot}
          catalogSchema={catalogSchema}
          onCatalogSchemaChange={setCatalogSchema}
        />
      </section>
      <section hidden={selectedTool !== "decompile"} className="min-h-0 flex-1">
        <DecompileSnapshotTool
          key={preloadedSnapshot ?? "default"}
          latestSnapshot={latestSnapshot}
          preloadedSnapshot={preloadedSnapshot}
        />
      </section>
      <section hidden={selectedTool !== "compare"} className="min-h-0 flex-1">
        <CompareSnapshotsTool latestSnapshot={latestSnapshot} />
      </section>
      <section hidden={selectedTool !== "examples"} className="min-h-0 flex-1">
        <ExamplesTool onUseExample={applyExample} />
      </section>
      <section hidden={selectedTool !== "payload"} className="min-h-0 flex-1">
        {preloadedPayload ? (
          <InspectPayloadTool
            key={preloadedPayload.toolCallId}
            payload={preloadedPayload}
          />
        ) : null}
      </section>
    </div>
  );
}
