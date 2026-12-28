"use client";

import { useAgent } from "@copilotkit/react-core/v2";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import { ProbeTabs } from "@/components/shared/ProbeTabs";

export function SubagentListingBriefProbe() {
  const { agent } = useAgent();

  return (
    <section
      aria-labelledby="subagent-listing-heading"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <header className="max-w-3xl shrink-0">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-700">
          Pydantic AI delegation
        </p>
        <h1
          id="subagent-listing-heading"
          className="mt-3 text-3xl font-semibold tracking-tight text-slate-950"
        >
          Delegate listing research to a subagent
        </h1>
      </header>

      <ProbeTabs
        idPrefix="subagent-listing-brief"
        label="Delegation probe sections"
        defaultTabId="run-inspect"
        tabs={[
          {
            id: "run-inspect",
            label: "Run / inspect",
            content: (
              <div className="space-y-4">
                <section className="rounded-xl border border-indigo-100 bg-indigo-50 p-5">
                  <h2 className="text-lg font-semibold text-slate-950">
                    Inspect the delegation
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    Open Inspector → Agent flow to follow the parent tool, child agent,
                    and child listing lookup. Agent catalog shows registered tools and
                    marks calls made during the latest turn, including the final A2UI
                    render.
                  </p>
                  <ol className="mt-3 list-inside list-decimal space-y-2 text-sm leading-6 text-slate-700">
                    <li>
                      <code>demo_agent</code> calls{" "}
                      <code>delegate_listing_research</code>
                    </li>
                    <li>
                      <code>listing_research_agent</code> calls{" "}
                      <code>get_synthetic_sale_listing</code>
                    </li>
                    <li>
                      <code>demo_agent</code> calls <code>render_summary_surface</code>
                    </li>
                  </ol>
                </section>
              </div>
            ),
          },
          {
            id: "a2ui-result",
            label: "A2UI result",
            content: (
              <section className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="text-lg font-semibold text-slate-950">A2UI result</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  The parent renders the child agent’s factual summary here after
                  delegation completes.
                </p>
                <div className="mt-4">
                  <GeneratedSurfacePreview messages={agent.messages} />
                </div>
              </section>
            ),
          },
        ]}
      />
    </section>
  );
}

export function SubagentListingBriefGuidance() {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold text-slate-950">Try it</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Send this prompt in this probe&apos;s chat sidebar:
      </p>
      <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-950 p-4 font-mono text-sm leading-6 text-slate-100">
        Use the listing research subagent to write a concise factual brief for LISTING-1
        from sample-sale-listings-v1, then show it as an A2UI card.
      </pre>
    </section>
  );
}
