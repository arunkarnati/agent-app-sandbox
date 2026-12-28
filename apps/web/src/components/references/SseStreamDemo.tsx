"use client";

import { useCallback, useRef, useState } from "react";
import { EventTimeline } from "@/components/shared/EventTimeline";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { useSteppedPlayback } from "@/hooks/useSteppedPlayback";
import { createServerSentEventParser } from "@/lib/integrations/serverSentEventParser";

const STREAM_INTERVAL_MS = 850;
const STREAM_CHUNKS = [
  ': keep-alive\n\nid: 42\nevent: update\ndata: {"status":"ready",',
  '"items":2}\n\n',
  'id: 43\nevent: complete\ndata: {"message":"All ',
  'done"}\n\n',
];

interface DispatchedEvent {
  name: string;
  payload: unknown;
}

export function SseStreamDemo() {
  const [events, setEvents] = useState<DispatchedEvent[]>([]);
  const parserRef = useRef(createServerSentEventParser());

  const processChunk = useCallback((chunkIndex: number) => {
    const frames = parserRef.current.push(STREAM_CHUNKS[chunkIndex]);
    const newEvents = frames.flatMap((frame) => {
      if (frame.data === undefined) return [];

      let payload: unknown = frame.data;
      try {
        payload = JSON.parse(frame.data);
      } catch {
        // SSE data is text and does not have to contain JSON.
      }

      const eventLine = frame.raw.split("\n").find((line) => line.startsWith("event:"));
      const name = eventLine?.slice("event:".length).trim() || "message";

      return [{ name, payload }];
    });

    setEvents((currentEvents) => [...currentEvents, ...newEvents]);
  }, []);

  const resetEvents = useCallback(() => {
    setEvents([]);
    parserRef.current = createServerSentEventParser();
  }, []);

  const playback = useSteppedPlayback({
    totalSteps: STREAM_CHUNKS.length,
    intervalMs: STREAM_INTERVAL_MS,
    visibleEventCount: events.length,
    onStep: processChunk,
    onReset: resetEvents,
  });

  const activeEvent = events[playback.activeEventIndex];

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">Watch an SSE stream</h4>
          <p className="mt-1 text-sm leading-5 text-slate-600">
            Chunks can split anywhere. A blank line dispatches a frame; comment lines
            are ignored.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={playback.replay}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Replay
          </button>
          <button
            type="button"
            onClick={playback.step}
            disabled={playback.isPlaying || playback.isComplete}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Step chunk
          </button>
          <button
            type="button"
            onClick={playback.reset}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Reset
          </button>
        </div>
      </div>

      <p className="mt-4 text-sm text-slate-600" role="status">
        {playback.isComplete
          ? "Complete"
          : `${playback.stepIndex} of ${STREAM_CHUNKS.length} chunks received`}
        {events.length > 0 ? ` · ${events.length} events dispatched` : ""}
      </p>

      {events.length > 0 ? (
        <div className="mt-4">
          <EventTimeline
            events={events.map(({ name }) => name)}
            selectedIndex={playback.activeEventIndex}
            onSelect={playback.setSelectedEventIndex}
            ariaLabel="Dispatched SSE events"
          />
        </div>
      ) : null}

      <div className="mt-4 grid min-w-0 gap-4 md:grid-cols-2">
        <section className="min-w-0" aria-label="Received stream chunks">
          <h5 className="mb-2 text-sm font-medium text-slate-700">Received chunks</h5>
          {playback.stepIndex > 0 ? (
            <ol className="max-h-72 space-y-2 overflow-auto">
              {STREAM_CHUNKS.slice(0, playback.stepIndex).map((chunk, index) => (
                <li key={index}>
                  <pre className="overflow-auto rounded-lg bg-slate-950 p-3 text-xs leading-5 text-slate-100">
                    <span className="mb-1 block font-sans text-slate-400">
                      Chunk {index + 1}
                    </span>
                    {chunk}
                  </pre>
                </li>
              ))}
            </ol>
          ) : (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
              Start the stream to inspect incoming chunks.
            </p>
          )}
        </section>

        <section className="min-w-0" aria-label="Selected event data">
          <h5 className="mb-2 text-sm font-medium text-slate-700">
            {activeEvent
              ? `Event ${playback.activeEventIndex + 1} · ${activeEvent.name}`
              : "Event data"}
          </h5>
          {activeEvent ? (
            <JsonPreview value={activeEvent.payload} />
          ) : (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
              Event data appears after a frame ends with a blank line.
            </p>
          )}
        </section>
      </div>
    </section>
  );
}
