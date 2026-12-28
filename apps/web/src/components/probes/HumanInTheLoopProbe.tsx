"use client";

import { useInterrupt, useAgent } from "@copilotkit/react-core/v2";
import type { BaseEvent } from "@ag-ui/client";
import { useEffect, useState } from "react";
import { EventTimeline } from "@/components/shared/EventTimeline";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { ProbeTabs } from "@/components/shared/ProbeTabs";

type SyntheticStatus = "Draft" | "Ready" | "Blocked";

function getProposedStatus(metadata?: Record<string, unknown>): SyntheticStatus | null {
  const status = metadata?.proposedStatus;
  return status === "Ready" || status === "Blocked" ? status : null;
}

export function HumanInTheLoopProbe() {
  const { agent } = useAgent();
  const [events, setEvents] = useState<BaseEvent[]>([]);
  const [status, setStatus] = useState<SyntheticStatus>("Draft");
  const [selectedEventIndex, setSelectedEventIndex] = useState<number | null>(null);
  const [isResolving, setIsResolving] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const approvalInterrupt = useInterrupt({
    renderInChat: false,
    render: ({ interrupt, resolve }) => {
      const proposedStatus = getProposedStatus(interrupt?.metadata);

      async function decide(approved: boolean) {
        setIsResolving(true);
        setDecisionError(null);
        try {
          await resolve({ approved });
          if (approved && proposedStatus) {
            setStatus(proposedStatus);
          }
        } catch (error) {
          setDecisionError(
            error instanceof Error ? error.message : "Could not submit the decision.",
          );
        } finally {
          setIsResolving(false);
        }
      }

      return (
        <section className="rounded-lg border border-amber-300 bg-amber-50 p-4">
          <h2 className="text-sm font-semibold text-amber-950">Approval required</h2>
          <p className="mt-2 text-sm text-amber-900">
            Review the proposed change in the shared chat. The current status remains
            unchanged until you approve.
          </p>
          {interrupt?.message ? (
            <p className="mt-2 text-sm text-amber-900">{interrupt.message}</p>
          ) : null}
          {proposedStatus ? (
            <p className="mt-2 text-sm font-medium text-amber-950">
              Proposed status: {proposedStatus}
            </p>
          ) : null}
          {decisionError ? (
            <p role="alert" className="mt-2 text-sm text-red-800">
              {decisionError}
            </p>
          ) : null}
          {isResolving ? (
            <p role="status" className="mt-2 text-sm text-amber-900">
              Submitting your decision…
            </p>
          ) : null}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={isResolving}
              onClick={() => void decide(true)}
              className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Approve
            </button>
            <button
              type="button"
              disabled={isResolving}
              onClick={() => void decide(false)}
              className="rounded-md bg-white px-3 py-2 text-sm font-medium text-amber-950 ring-1 ring-amber-400 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Reject
            </button>
          </div>
        </section>
      );
    },
  });

  useEffect(() => {
    const subscription = agent.subscribe({
      onRunInitialized() {
        setSelectedEventIndex(null);
      },
      onEvent({ event }) {
        setEvents((current) => [...current.slice(-79), event]);
      },
    });

    return () => subscription.unsubscribe();
  }, [agent]);

  const selectedEvent =
    selectedEventIndex === null ? events.at(-1) : events[selectedEventIndex];

  return (
    <section
      className="flex h-full min-h-0 flex-col overflow-hidden"
      aria-labelledby="human-in-the-loop-title"
    >
      <header className="shrink-0 border-b border-slate-200 pb-4">
        <h1 id="human-in-the-loop-title" className="text-2xl font-semibold">
          Approve or reject an agent tool call
        </h1>
      </header>

      <ProbeTabs
        idPrefix="human-approval"
        label="Approval probe sections"
        defaultTabId="approval"
        tabs={[
          {
            id: "approval",
            label: "Approval",
            content: (
              <div className="space-y-4">
                <section
                  className="rounded-lg border border-slate-200 bg-white p-4"
                  aria-labelledby="synthetic-status-title"
                >
                  <h2
                    id="synthetic-status-title"
                    className="text-sm font-semibold text-slate-900"
                  >
                    Synthetic status
                  </h2>
                  <p className="mt-2 text-2xl font-semibold text-slate-900">{status}</p>
                  <p className="mt-2 text-sm text-slate-600">
                    This value exists only in this mounted page; the approval tool has
                    no external side effects.
                  </p>
                </section>
                <div aria-live="polite">{approvalInterrupt}</div>
              </div>
            ),
          },
          {
            id: "ag-ui-trace",
            label: "AG-UI trace",
            content: (
              <section aria-label="AG-UI approval trace">
                <EventTimeline
                  events={events.map((event) => event.type)}
                  selectedIndex={selectedEventIndex ?? Math.max(events.length - 1, 0)}
                  onSelect={setSelectedEventIndex}
                  ariaLabel="Approval and resume events"
                  emptyMessage="Send a prompt in the shared chat to start an approval run."
                />
                {selectedEvent ? (
                  <div className="mt-3">
                    <JsonPreview value={selectedEvent} />
                  </div>
                ) : null}
              </section>
            ),
          },
        ]}
      />
    </section>
  );
}
