"use client";

import { EventTimeline } from "@/components/shared/EventTimeline";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { useSteppedPlayback } from "@/hooks/useSteppedPlayback";

const STREAM_INTERVAL_MS = 850;

type AgUiEvent =
  | { type: "RUN_STARTED"; threadId: string; runId: string }
  | { type: "TEXT_MESSAGE_START"; messageId: string; role: "assistant" }
  | { type: "TEXT_MESSAGE_CONTENT"; messageId: string; delta: string }
  | { type: "TEXT_MESSAGE_END"; messageId: string }
  | { type: "RUN_FINISHED"; threadId: string; runId: string };

const STREAM_EVENTS: AgUiEvent[] = [
  { type: "RUN_STARTED", threadId: "thread_demo_1", runId: "run_demo_1" },
  { type: "TEXT_MESSAGE_START", messageId: "message_demo_1", role: "assistant" },
  {
    type: "TEXT_MESSAGE_CONTENT",
    messageId: "message_demo_1",
    delta: "Pine Ridge is open ",
  },
  {
    type: "TEXT_MESSAGE_CONTENT",
    messageId: "message_demo_1",
    delta: "with mostly clear conditions.",
  },
  { type: "TEXT_MESSAGE_END", messageId: "message_demo_1" },
  { type: "RUN_FINISHED", threadId: "thread_demo_1", runId: "run_demo_1" },
];

export function AgUiStreamDemo() {
  const playback = useSteppedPlayback({
    totalSteps: STREAM_EVENTS.length,
    intervalMs: STREAM_INTERVAL_MS,
  });
  const activeEvent = STREAM_EVENTS[playback.activeEventIndex];
  const response = STREAM_EVENTS.slice(0, playback.stepIndex)
    .flatMap((event) => (event.type === "TEXT_MESSAGE_CONTENT" ? [event.delta] : []))
    .join("");

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">Watch an AG-UI run</h4>
          <p className="mt-1 text-sm leading-5 text-slate-600">
            Run lifecycle events surround a message whose text arrives in deltas. This
            shows AG-UI events directly; transport framing is separate.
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
            Step event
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
        {playback.status} · {playback.stepIndex} of {STREAM_EVENTS.length} events
        received
      </p>

      <div className="mt-4">
        <EventTimeline
          events={STREAM_EVENTS.slice(0, playback.stepIndex).map(({ type }) => type)}
          selectedIndex={playback.activeEventIndex}
          onSelect={playback.setSelectedEventIndex}
          ariaLabel="AG-UI events"
          emptyMessage="Events will appear here as the run progresses."
        />
      </div>

      <div className="mt-4 grid min-w-0 gap-4 md:grid-cols-2">
        <section className="min-w-0" aria-label="Assembled assistant message">
          <h5 className="mb-2 text-sm font-medium text-slate-700">Assistant message</h5>
          {response ? (
            <p className="min-h-24 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-800">
              {response}
            </p>
          ) : (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
              Text appears here as content deltas arrive.
            </p>
          )}
        </section>

        <section className="min-w-0" aria-label="Selected event payload">
          <h5 className="mb-2 text-sm font-medium text-slate-700">
            {activeEvent
              ? `Event ${playback.activeEventIndex + 1} · ${activeEvent.type}`
              : "Event payload"}
          </h5>
          {activeEvent ? (
            <JsonPreview value={activeEvent} />
          ) : (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
              Select an event to inspect its payload.
            </p>
          )}
        </section>
      </div>
    </section>
  );
}
