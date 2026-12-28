"use client";

import { useEffect, useState } from "react";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import {
  isA2UISnapshotFixtureCatalog,
  type A2UISnapshotFixtureCatalog,
} from "@/lib/a2ui/snapshotFixtures";

type SnapshotFixtureState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "loaded"; catalog: A2UISnapshotFixtureCatalog };

export function useA2UISnapshotFixtures(): SnapshotFixtureState {
  const [catalog, setCatalog] = useState<A2UISnapshotFixtureCatalog>();
  const [loadError, setLoadError] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();

    async function loadFixtures() {
      try {
        const payload = await fetchJsonResponse<unknown>(
          "/api/a2ui/snapshots",
          { signal: controller.signal },
          "Unable to load A2UI snapshot fixtures.",
        );

        if (!isA2UISnapshotFixtureCatalog(payload)) {
          throw new Error(
            "The snapshot fixture endpoint returned an invalid response.",
          );
        }

        setCatalog(payload);
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load A2UI snapshot fixtures.",
          );
        }
      }
    }

    void loadFixtures();
    return () => controller.abort();
  }, []);

  if (loadError) {
    return { status: "error", message: loadError };
  }

  if (!catalog) {
    return { status: "loading" };
  }

  return { status: "loaded", catalog };
}
