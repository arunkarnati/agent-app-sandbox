"use client";

import { useId, useState } from "react";
import { EventTimeline } from "@/components/shared/EventTimeline";
import { JsonPreview } from "@/components/shared/JsonPreview";

export interface ServiceRunInspectorProps {
  events: ServiceRunEvent[];
  runResponse: unknown;
  output: string;
}

export interface ServiceRunEvent {
  name: string;
  payload: unknown;
}

export function ServiceRunInspector({
  events,
  runResponse,
  output,
}: ServiceRunInspectorProps) {
  const [selectedEvent, setSelectedEvent] = useState<ServiceRunEvent | null>(null);
  const inspectorId = useId();
  const activeEvent =
    selectedEvent && events.includes(selectedEvent)
      ? selectedEvent
      : (events.at(-1) ?? null);
  const activeEventIndex = activeEvent ? events.indexOf(activeEvent) : -1;
  const eventHeadingId = `${inspectorId}-event-payload-heading`;
  const responseHeadingId = `${inspectorId}-serialized-response-heading`;

  return (
    <article className="min-h-96 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Live run inspector
          </p>
          <h2 className="mt-2 text-xl font-semibold">Events and response</h2>
        </div>
        <span className="text-sm text-slate-500">{events.length} events</span>
      </div>
      {output ? (
        <pre className="mt-5 max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-4 text-sm leading-6 text-slate-100">
          {output}
        </pre>
      ) : (
        <p className="mt-5 rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-500">
          Start a run to see the response stream here.
        </p>
      )}
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <section className="min-w-0" aria-labelledby={eventHeadingId}>
          <h3 id={eventHeadingId} className="mb-2 text-sm font-medium text-slate-700">
            {activeEventIndex >= 0
              ? `Event ${activeEventIndex + 1}: ${activeEvent?.name}`
              : "Event payload"}
          </h3>
          {activeEvent ? (
            <JsonPreview value={activeEvent.payload} />
          ) : (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
              Event payloads will appear here when the run starts.
            </p>
          )}
        </section>
        <section className="min-w-0" aria-labelledby={responseHeadingId}>
          <h3
            id={responseHeadingId}
            className="mb-2 text-sm font-medium text-slate-700"
          >
            Serialized response
          </h3>
          {runResponse !== undefined ? (
            <JsonPreview value={runResponse} />
          ) : (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
              The final response appears here when the provider sends a completed or
              failed event.
            </p>
          )}
        </section>
      </div>
      {events.length > 0 ? (
        <div className="mt-5">
          <EventTimeline
            events={events.map(({ name }) => name)}
            selectedIndex={activeEventIndex}
            onSelect={(index) => setSelectedEvent(events[index] ?? null)}
            ariaLabel="Observed service events"
            listClassName="max-h-40 overflow-y-auto"
          />
        </div>
      ) : null}
    </article>
  );
}
