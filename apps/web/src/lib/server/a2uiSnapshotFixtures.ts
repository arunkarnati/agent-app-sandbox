import "server-only";

import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  parseA2UISnapshotFixture,
  type A2UISnapshotFixtureCatalog,
  type A2UISnapshotFixtureWarning,
} from "@/lib/a2ui/snapshotFixtures";

const REPOSITORY_ROOT = resolve(process.cwd(), "../..");
const SNAPSHOT_FIXTURE_DIRECTORY = resolve(REPOSITORY_ROOT, "fixtures/a2ui/snapshots");

export async function loadA2UISnapshotFixtureCatalog(): Promise<A2UISnapshotFixtureCatalog> {
  const entries = await readdir(SNAPSHOT_FIXTURE_DIRECTORY, { withFileTypes: true });
  const fixtureFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));

  const snapshots: A2UISnapshotFixtureCatalog["snapshots"] = [];
  const warnings: A2UISnapshotFixtureWarning[] = [];

  for (const fileName of fixtureFiles) {
    try {
      const contents = await readFile(
        resolve(SNAPSHOT_FIXTURE_DIRECTORY, fileName),
        "utf8",
      );
      snapshots.push(parseA2UISnapshotFixture(JSON.parse(contents), fileName));
    } catch (error) {
      warnings.push({
        fileName,
        message: error instanceof Error ? error.message : "Unable to read fixture.",
      });
    }
  }

  return { snapshots, warnings };
}
