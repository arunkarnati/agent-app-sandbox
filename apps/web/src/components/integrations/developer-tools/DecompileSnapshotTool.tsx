import { useState } from "react";
import { z } from "zod";
import { DEFAULT_SNAPSHOT_JSON } from "@/lib/a2ui/snapshotDefaults";
import { parseSnapshotJson } from "@/lib/a2ui/snapshotOperations";
import { DeveloperToolHeading } from "./DeveloperToolHeading";
import { postDeveloperTool } from "@/lib/client/postDeveloperTool";

const decompileResultSchema = z.object({ express_source: z.string() });

export function DecompileSnapshotTool({
  latestSnapshot,
  preloadedSnapshot,
}: {
  latestSnapshot: string;
  preloadedSnapshot?: string;
}) {
  const [snapshot, setSnapshot] = useState(preloadedSnapshot ?? DEFAULT_SNAPSHOT_JSON);
  const [expressSource, setExpressSource] = useState<string>();
  const [error, setError] = useState<string>();
  const [isDecompiling, setIsDecompiling] = useState(false);

  async function decompileSnapshot() {
    setError(undefined);
    setExpressSource(undefined);
    let operations;
    try {
      operations = parseSnapshotJson(snapshot);
    } catch (parseError) {
      setError(
        parseError instanceof Error ? parseError.message : "Invalid snapshot JSON.",
      );
      return;
    }

    setIsDecompiling(true);
    try {
      const result = await postDeveloperTool(
        "/api/developer-tools/decompile-a2ui-snapshot",
        { operations },
        decompileResultSchema,
        "A2UI snapshot could not be converted to Express.",
      );
      setExpressSource(result.express_source);
    } catch (decompileError) {
      setError(
        decompileError instanceof Error
          ? decompileError.message
          : "Could not convert the snapshot to Express.",
      );
    } finally {
      setIsDecompiling(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <DeveloperToolHeading
        title="Convert snapshot to Express"
        description="Extract reusable v1.0 surface structure as A2UI Express. Hydration data is omitted; conversion uses the sandbox basic catalog."
      />
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setSnapshot(latestSnapshot)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Load latest compiled snapshot
        </button>
        <button
          type="button"
          disabled={isDecompiling}
          onClick={decompileSnapshot}
          className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:cursor-wait disabled:opacity-60"
        >
          {isDecompiling ? "Converting…" : "Convert to Express"}
        </button>
        {error ? (
          <p role="alert" className="text-sm text-rose-700">
            {error}
          </p>
        ) : null}
      </div>
      <label className="flex min-h-0 flex-1 flex-col text-sm font-medium text-slate-700">
        Snapshot JSON
        <textarea
          value={snapshot}
          onChange={(event) => setSnapshot(event.target.value)}
          spellCheck={false}
          className="mt-1 min-h-32 w-full flex-1 resize-none overflow-y-scroll rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        />
      </label>
      {expressSource ? (
        <label className="block text-sm font-medium text-slate-700">
          Reusable A2UI Express source
          <textarea
            readOnly
            value={expressSource}
            spellCheck={false}
            className="mt-1 min-h-40 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100"
          />
        </label>
      ) : null}
    </div>
  );
}
