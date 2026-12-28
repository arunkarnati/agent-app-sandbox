"use client";

import { useMemo, useRef, useState } from "react";
import type { A2UIClientEventMessage } from "@copilotkit/a2ui-renderer";
import { SnapshotMessageFlow } from "@/components/playground/spaces/SnapshotMessageFlow";
import { SnapshotJsonEditor } from "@/components/playground/spaces/SnapshotJsonEditor";
import { SnapshotSurfacePreview } from "@/components/playground/spaces/SnapshotSurfacePreview";
import type { A2UISnapshotFixture } from "@/lib/a2ui/snapshotFixtures";
import {
  getJsonStringFieldOffset,
  getOperationOffsets,
  parseSnapshotSource as validateSnapshotSource,
} from "@/lib/a2ui/snapshotValidation";

type ValidSnapshotPreview = {
  operations: A2UISnapshotFixture["operations"];
  surfaceId: string;
  componentCount: number;
};

type SnapshotEditorDraft = {
  source: string;
  lastValidPreview: ValidSnapshotPreview;
};

const snapshotDrafts = new Map<string, SnapshotEditorDraft>();

export function EditableA2UISnapshot({ fixture }: { fixture: A2UISnapshotFixture }) {
  const [draft, setDraft] = useState(() => getSnapshotDraft(fixture, snapshotDrafts));
  const { source, lastValidPreview } = draft;
  const [previewTheme, setPreviewTheme] = useState<"light" | "dark">("light");
  const [lastAction, setLastAction] = useState<A2UIClientEventMessage>();
  const [selectedMessageNumber, setSelectedMessageNumber] = useState<number | null>(
    null,
  );
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const preview = useMemo(
    () => parseSnapshotSource(source, fixture.fileName),
    [fixture.fileName, source],
  );
  const displayedPreview = "error" in preview ? lastValidPreview : preview;
  const previewThroughMessage =
    selectedMessageNumber === null
      ? displayedPreview.operations.length
      : Math.min(selectedMessageNumber, displayedPreview.operations.length);
  const previewOperations = displayedPreview.operations.slice(0, previewThroughMessage);

  function updateSource(nextSource: string) {
    const nextPreview = parseSnapshotSource(nextSource, fixture.fileName);
    const nextDraft = {
      source: nextSource,
      lastValidPreview: "error" in nextPreview ? lastValidPreview : nextPreview,
    };
    snapshotDrafts.set(fixture.id, nextDraft);
    setDraft(nextDraft);
  }

  function selectMessage(messageNumber: number) {
    setSelectedMessageNumber(messageNumber);
    const offsets = getOperationOffsets(source);
    const start = offsets[messageNumber - 1];
    if (start === undefined) return;
    const nextOperation = offsets[messageNumber];
    const end = source.lastIndexOf("}", nextOperation ?? source.length) + 1;
    if (end <= start) return;
    editorRef.current?.focus();
    editorRef.current?.setSelectionRange(start, end);
  }

  function selectComponent(componentId: string) {
    const offset = getJsonStringFieldOffset(source, "id", componentId);
    if (offset === null) return;
    editorRef.current?.focus();
    editorRef.current?.setSelectionRange(offset, offset + componentId.length + 2);
  }

  return (
    <>
      <div className="lg:col-span-2">
        <SnapshotMessageFlow
          operations={displayedPreview.operations}
          selectedMessageNumber={previewThroughMessage}
          onSelectMessage={selectMessage}
          onSelectComponent={selectComponent}
          onSelectDataPath={(messageNumber, path) => {
            const offsets = getOperationOffsets(source);
            const start = offsets[messageNumber - 1];
            if (start === undefined) return;
            const end = offsets[messageNumber] ?? source.length;
            const offset = getJsonStringFieldOffset(source, "path", path, start, end);
            if (offset === null) return;
            editorRef.current?.focus();
            editorRef.current?.setSelectionRange(offset, offset + path.length + 2);
          }}
        />
      </div>
      <SnapshotJsonEditor
        fixtureId={fixture.id}
        source={source}
        operations={displayedPreview.operations}
        error={"error" in preview ? preview : undefined}
        messageCount={displayedPreview.operations.length}
        componentCount={displayedPreview.componentCount}
        editorRef={editorRef}
        onChange={updateSource}
        onReset={() => {
          updateSource(JSON.stringify(fixture.operations, null, 2));
          setSelectedMessageNumber(null);
        }}
      />
      <SnapshotSurfacePreview
        fixture={fixture}
        operations={previewOperations}
        surfaceId={displayedPreview.surfaceId}
        previewThroughMessage={previewThroughMessage}
        totalMessages={displayedPreview.operations.length}
        componentCount={displayedPreview.componentCount}
        theme={previewTheme}
        onThemeChange={setPreviewTheme}
        onSelectComponent={selectComponent}
        onAction={setLastAction}
        lastAction={lastAction}
      />
    </>
  );
}

function createSnapshotPreview(
  operations: A2UISnapshotFixture["operations"],
  surfaceId: string,
): ValidSnapshotPreview {
  return {
    operations,
    surfaceId,
    componentCount: countSnapshotComponents(operations),
  };
}

function getSnapshotDraft(
  fixture: A2UISnapshotFixture,
  drafts: Map<string, SnapshotEditorDraft>,
): SnapshotEditorDraft {
  return (
    drafts.get(fixture.id) ?? {
      source: JSON.stringify(fixture.operations, null, 2),
      lastValidPreview: createSnapshotPreview(fixture.operations, fixture.surfaceId),
    }
  );
}

function parseSnapshotSource(source: string, fileName: string) {
  const result = validateSnapshotSource(source, fileName);
  return "error" in result
    ? result
    : createSnapshotPreview(result.operations, result.surfaceId);
}

function countSnapshotComponents(operations: A2UISnapshotFixture["operations"]) {
  const components = new Map<string, unknown>();
  for (const operation of operations) {
    if ("createSurface" in operation) components.clear();
    const payload = operation.createSurface ?? operation.updateComponents;
    if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
      continue;
    }
    const updates = (payload as Record<string, unknown>).components;
    if (!Array.isArray(updates)) continue;
    for (const component of updates) {
      if (
        typeof component === "object" &&
        component !== null &&
        !Array.isArray(component) &&
        typeof (component as Record<string, unknown>).id === "string"
      ) {
        components.set((component as Record<string, unknown>).id as string, component);
      }
    }
  }
  return components.size;
}
