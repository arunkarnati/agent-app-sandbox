"use client";

import { useRouter, useSearchParams } from "next/navigation";
import type {
  A2UISnapshotFixture,
  A2UISnapshotFixtureCatalog,
} from "@/lib/a2ui/snapshotFixtures";
import { SnapshotFixtureWarnings } from "./SnapshotFixtureWarnings";
import { SnapshotFixtureSelector } from "./SnapshotFixtureSelector";
import { EditableA2UISnapshot } from "./EditableA2UISnapshot";
import { useA2UISnapshotFixtures } from "./useA2UISnapshotFixtures";

export function A2UISnapshotPlaygroundSpace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fixtureState = useA2UISnapshotFixtures();

  if (fixtureState.status === "loading") {
    return (
      <SnapshotFixtureStatus role="status" message="Loading A2UI snapshot fixtures…" />
    );
  }

  if (fixtureState.status === "error") {
    return (
      <SnapshotFixtureStatus
        role="alert"
        message={`Could not load the A2UI snapshot fixtures: ${fixtureState.message}`}
      />
    );
  }

  const { catalog } = fixtureState;
  const selectedFixtureId = searchParams.get("fixture");
  const selectedFixture =
    catalog.snapshots.find(({ id }) => id === selectedFixtureId) ??
    catalog.snapshots[0];

  if (!selectedFixture) {
    return (
      <div className="space-y-4">
        <SnapshotFixtureStatus message="No valid A2UI v1.0 snapshot fixtures were found in fixtures/a2ui/snapshots/." />
        <SnapshotFixtureWarnings warnings={catalog.warnings} />
      </div>
    );
  }

  function selectFixture(fixtureId: string) {
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set("mode", "snapshots");
    nextParams.set("fixture", fixtureId);
    router.push(`/playgrounds/a2ui-lab?${nextParams.toString()}`, {
      scroll: false,
    });
  }

  return (
    <SnapshotFixtureView
      catalog={catalog}
      selectedFixture={selectedFixture}
      onFixtureChange={selectFixture}
    />
  );
}

type SnapshotFixtureViewProps = {
  catalog: A2UISnapshotFixtureCatalog;
  selectedFixture: A2UISnapshotFixture;
  onFixtureChange: (fixtureId: string) => void;
};

function SnapshotFixtureView({
  catalog,
  selectedFixture,
  onFixtureChange,
}: SnapshotFixtureViewProps) {
  return (
    <div className="space-y-5">
      <SnapshotFixtureSelector
        fixtures={catalog.snapshots}
        selectedFixture={selectedFixture}
        onFixtureChange={onFixtureChange}
      />
      <SnapshotFixtureWarnings warnings={catalog.warnings} />
      <div className="grid gap-5 lg:grid-cols-2">
        <EditableA2UISnapshot key={selectedFixture.id} fixture={selectedFixture} />
      </div>
    </div>
  );
}

type SnapshotFixtureStatusProps = {
  message: string;
  role?: "alert" | "status";
};

function SnapshotFixtureStatus({ message, role }: SnapshotFixtureStatusProps) {
  return (
    <p
      role={role}
      className={
        role === "alert"
          ? "rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900"
          : "rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600"
      }
    >
      {message}
    </p>
  );
}
