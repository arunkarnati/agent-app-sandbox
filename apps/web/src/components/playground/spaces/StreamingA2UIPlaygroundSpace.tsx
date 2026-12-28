"use client";

import { A2UIProvider, A2UIRenderer, useA2UI } from "@copilotkit/a2ui-renderer";
import { useCallback, useEffect, useRef, useState } from "react";
import { EventTimeline } from "@/components/shared/EventTimeline";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { useSteppedPlayback } from "@/hooks/useSteppedPlayback";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";

const SURFACE_ID = "playground-trail-conditions";
const STREAM_INTERVAL_MS = 850;

function getPlaybackButtonLabel(receivedCount: number, isComplete: boolean) {
  if (receivedCount === 0) return "Start stream";
  if (isComplete) return "Replay";
  return "Resume";
}

const STREAM_MESSAGES: { label: string; operation: A2UIOperation }[] = [
  {
    label: "Create the surface structure",
    operation: {
      version: "1.0",
      createSurface: {
        surfaceId: SURFACE_ID,
        catalogId: "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json",
        components: [
          { id: "root", component: "Card", child: "content" },
          {
            id: "content",
            component: "Column",
            children: ["title", "conditions", "temperature", "recommendation"],
          },
          { id: "title", component: "Text", text: { "@path": "/title" } },
          { id: "conditions", component: "Text", text: { "@path": "/conditions" } },
          {
            id: "temperature",
            component: "Text",
            text: { "@path": "/temperature" },
            variant: "caption",
          },
          {
            id: "recommendation",
            component: "Text",
            text: { "@path": "/recommendation" },
          },
        ],
      },
    },
  },
  {
    label: "Set the card title",
    operation: {
      version: "1.0",
      updateDataModel: {
        surfaceId: SURFACE_ID,
        path: "/title",
        value: "Pine Ridge trail conditions",
      },
    },
  },
  {
    label: "Add the current conditions",
    operation: {
      version: "1.0",
      updateDataModel: {
        surfaceId: SURFACE_ID,
        path: "/conditions",
        value: "Mostly clear with a light breeze",
      },
    },
  },
  {
    label: "Add the temperature",
    operation: {
      version: "1.0",
      updateDataModel: {
        surfaceId: SURFACE_ID,
        path: "/temperature",
        value: "18°C · Updated just now",
      },
    },
  },
  {
    label: "Add the trail recommendation",
    operation: {
      version: "1.0",
      updateDataModel: {
        surfaceId: SURFACE_ID,
        path: "/recommendation",
        value: "Open today. Bring water and expect a few damp sections near the ridge.",
      },
    },
  },
];

export function StreamingA2UIPlaygroundSpace() {
  const [resetKey, setResetKey] = useState(0);
  const resetSurface = useCallback(() => setResetKey((key) => key + 1), []);
  const playback = useSteppedPlayback({
    totalSteps: STREAM_MESSAGES.length,
    intervalMs: STREAM_INTERVAL_MS,
    onReset: resetSurface,
  });
  const receivedCount = playback.stepIndex;
  const activeMessage = STREAM_MESSAGES[playback.activeEventIndex];

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Synthetic trail update
          </h3>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
            A local A2UI 1.0 sequence sends the surface structure first, then fills in
            its data model over four messages. No model or backend is involved.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {playback.isPlaying ? (
            <button type="button" onClick={playback.pause} className={buttonClass}>
              Pause
            </button>
          ) : (
            <button type="button" onClick={playback.start} className={buttonClass}>
              {getPlaybackButtonLabel(receivedCount, playback.isComplete)}
            </button>
          )}
          <button
            type="button"
            onClick={playback.step}
            disabled={playback.isComplete}
            className={buttonClass}
          >
            Step
          </button>
          <button type="button" onClick={playback.reset} className={buttonClass}>
            Reset
          </button>
        </div>
      </section>

      <p role="status" aria-live="polite" className="text-sm text-slate-600">
        {playback.status} · {receivedCount} of {STREAM_MESSAGES.length} messages
        received
      </p>

      <EventTimeline
        events={STREAM_MESSAGES.slice(0, receivedCount).map(({ label }) => label)}
        selectedIndex={playback.activeEventIndex}
        onSelect={playback.setSelectedEventIndex}
        ariaLabel="Streamed events"
        emptyMessage="Events will appear here as they arrive."
      />

      <div className="grid items-start gap-5 md:grid-cols-2">
        <section className="min-w-0" aria-labelledby="stream-surface-title">
          <h3
            id="stream-surface-title"
            className="mb-2 text-sm font-semibold text-slate-900"
          >
            {activeMessage
              ? `Rendered surface after event ${playback.activeEventIndex + 1}`
              : "Rendered surface"}
          </h3>
          <div className="flex min-h-72 min-w-0 flex-col rounded-xl border border-slate-200 bg-slate-50 p-4">
            <A2UIProvider key={`${resetKey}-${playback.activeEventIndex}`}>
              <StreamingSurface
                operations={STREAM_MESSAGES.slice(0, playback.activeEventIndex + 1).map(
                  ({ operation }) => operation,
                )}
              />
            </A2UIProvider>
          </div>
        </section>

        <section className="min-w-0" aria-labelledby="stream-payload-title">
          <h3
            id="stream-payload-title"
            className="mb-2 text-sm font-semibold text-slate-900"
          >
            {activeMessage
              ? `Event ${playback.activeEventIndex + 1} payload`
              : "Event payload"}
          </h3>
          {activeMessage ? (
            <JsonPreview value={activeMessage.operation} />
          ) : (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
              Payloads will appear here as events arrive.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

const buttonClass =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600";

function StreamingSurface({ operations }: { operations: A2UIOperation[] }) {
  const { processMessages } = useA2UI();
  const processedCount = useRef(0);

  useEffect(() => {
    const newOperations = operations.slice(processedCount.current);
    if (newOperations.length === 0) return;
    processMessages(newOperations);
    processedCount.current = operations.length;
  }, [operations, processMessages]);

  return (
    <A2UIRenderer
      surfaceId={SURFACE_ID}
      className="min-h-0 flex-1 overflow-auto [&>*]:max-w-[calc(100%-1rem)]"
      fallback={
        <p className="text-sm text-slate-500">
          The surface will appear when its first event arrives.
        </p>
      }
    />
  );
}
