"use client";

import { A2UIProvider, useA2UI } from "@copilotkit/a2ui-renderer";
import type { Message } from "@ag-ui/client";
import { useEffect } from "react";
import { useGeneratedSurfaceUpdates } from "@/hooks/useGeneratedSurfaceUpdates";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import { stringifySnapshot } from "@/lib/a2ui/snapshotOperations";

type CurrentRenderedA2UISnapshotProps = {
  messages: Message[];
  surfaceId: string;
  onSnapshotChange: (snapshotJson: string | undefined) => void;
};

type RenderedSurfaceModel = {
  id: string;
  protocolVersion?: string;
  defaultCatalog?: { id: string };
  dataModel: { get: (path: string) => unknown };
  componentsModel: {
    values: () => Iterable<{ componentTree: unknown }>;
  };
  metadata?: unknown;
  sendDataModel?: boolean;
};

export function CurrentRenderedA2UISnapshot({
  messages,
  surfaceId,
  onSnapshotChange,
}: CurrentRenderedA2UISnapshotProps) {
  return (
    <A2UIProvider>
      <CurrentRenderedA2UISnapshotReader
        messages={messages}
        surfaceId={surfaceId}
        onSnapshotChange={onSnapshotChange}
      />
    </A2UIProvider>
  );
}

function CurrentRenderedA2UISnapshotReader({
  messages,
  surfaceId,
  onSnapshotChange,
}: CurrentRenderedA2UISnapshotProps) {
  useGeneratedSurfaceUpdates(messages, { surfaceId });
  const { getSurface, version } = useA2UI();

  useEffect(() => {
    const surface = getSurface(surfaceId) as RenderedSurfaceModel | undefined;
    if (!surface) {
      onSnapshotChange(undefined);
      return;
    }

    const createSurface: Record<string, unknown> = {
      surfaceId: surface.id,
      components: [...surface.componentsModel.values()].map(
        (component) => component.componentTree,
      ),
    };
    if (surface.defaultCatalog?.id) {
      createSurface.catalogId = surface.defaultCatalog.id;
    }

    const dataModel = surface.dataModel.get("/");
    if (isRecord(dataModel)) {
      createSurface.dataModel = dataModel;
    }
    if (surface.metadata) {
      createSurface.metadata = surface.metadata;
    }
    if (surface.sendDataModel !== undefined) {
      createSurface.sendDataModel = surface.sendDataModel;
    }

    const operations: A2UIOperation[] = [
      {
        version: surface.protocolVersion ?? "1.0",
        createSurface,
      },
    ];
    onSnapshotChange(`${stringifySnapshot(operations)}\n`);
  }, [getSurface, onSnapshotChange, surfaceId, version]);

  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
