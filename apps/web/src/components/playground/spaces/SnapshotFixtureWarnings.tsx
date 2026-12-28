import type { A2UISnapshotFixtureWarning } from "@/lib/a2ui/snapshotFixtures";

export function SnapshotFixtureWarnings({
  warnings,
}: {
  warnings: A2UISnapshotFixtureWarning[];
}) {
  if (warnings.length === 0) {
    return null;
  }

  return (
    <details className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <summary className="cursor-pointer font-medium">
        {warnings.length} fixture file(s) skipped
      </summary>
      <ul className="mt-3 list-disc space-y-1 pl-5">
        {warnings.map(({ fileName, message }) => (
          <li key={fileName}>
            <code>{fileName}</code>: {message}
          </li>
        ))}
      </ul>
    </details>
  );
}
