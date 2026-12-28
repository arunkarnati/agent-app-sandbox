import { useState } from "react";
import type { A2UISnapshotFixture } from "@/lib/a2ui/snapshotFixtures";

type SnapshotFixtureSelectorProps = {
  fixtures: A2UISnapshotFixture[];
  selectedFixture: A2UISnapshotFixture;
  onFixtureChange: (fixtureId: string) => void;
};

export function SnapshotFixtureSelector({
  fixtures,
  selectedFixture,
  onFixtureChange,
}: SnapshotFixtureSelectorProps) {
  const [linkStatus, setLinkStatus] = useState("");

  return (
    <section
      aria-labelledby="snapshot-starters-title"
      className="rounded-xl border border-slate-200 bg-white p-4"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="snapshot-starters-title" className="text-sm font-semibold">
            Try a snapshot
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Choose a local A2UI 1.0 example. No model or backend service is used.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const clipboard = navigator.clipboard;
            if (!clipboard) {
              setLinkStatus("Clipboard access is unavailable.");
              return;
            }
            void clipboard
              .writeText(window.location.href)
              .then(() => setLinkStatus("Fixture link copied."))
              .catch(() => setLinkStatus("Could not copy fixture link."));
          }}
          className="text-sm font-medium text-indigo-700 hover:text-indigo-900"
        >
          Copy fixture link
        </button>
      </div>
      {linkStatus ? (
        <p role="status" className="mb-3 text-sm text-slate-600">
          {linkStatus}
        </p>
      ) : null}
      <div
        className="grid gap-3 sm:grid-cols-2"
        role="group"
        aria-label="Snapshot starters"
      >
        {fixtures.map(({ id, title, description }) => {
          const isSelected = id === selectedFixture.id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onFixtureChange(id)}
              className={`rounded-lg border p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                isSelected
                  ? "border-indigo-600 bg-indigo-50"
                  : "border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50"
              }`}
            >
              <span className="block text-sm font-semibold text-slate-900">
                {title}
              </span>
              <span className="mt-1 block text-sm leading-5 text-slate-600">
                {description}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
