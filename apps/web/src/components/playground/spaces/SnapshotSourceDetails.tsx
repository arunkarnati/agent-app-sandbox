import type { A2UISnapshotFixture } from "@/lib/a2ui/snapshotFixtures";

export function SnapshotSourceDetails({ fixture }: { fixture: A2UISnapshotFixture }) {
  return (
    <section className="min-w-0" aria-labelledby="snapshot-details-title">
      <h3 id="snapshot-details-title" className="mb-2 text-sm font-semibold">
        Source fixture
      </h3>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-slate-500">Protocol</dt>
          <dd className="font-medium">A2UI 1.0</dd>
          <dt className="text-slate-500">Fixture</dt>
          <dd className="break-all font-mono text-xs">{fixture.fileName}</dd>
          <dt className="text-slate-500">Source surface</dt>
          <dd className="break-all font-mono text-xs">{fixture.surfaceId}</dd>
          <dt className="text-slate-500">Source messages</dt>
          <dd className="font-medium">{fixture.operations.length}</dd>
        </dl>
      </div>
    </section>
  );
}
