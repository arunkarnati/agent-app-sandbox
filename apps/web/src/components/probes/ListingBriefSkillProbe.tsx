"use client";

import { useAgent } from "@copilotkit/react-core/v2";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";

export interface ListingBriefSkillMetadata {
  name: string;
  description: string;
}

export function ListingBriefSkillProbe() {
  const { agent } = useAgent();

  return (
    <section
      aria-labelledby="listing-brief-heading"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <header className="max-w-3xl shrink-0">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-700">
          Agent Skills
        </p>
        <h1
          id="listing-brief-heading"
          className="mt-3 text-3xl font-semibold tracking-tight text-slate-950"
        >
          Load an agent skill for listing research
        </h1>
      </header>

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto py-4">
        <div className="space-y-4">
          <section className="rounded-xl bg-slate-50 p-5">
            <h2 className="text-lg font-semibold text-slate-950">
              Tool calls to inspect
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Open Inspector → Agent catalog to see registered tools and which ones the
              latest turn called.
            </p>
            <ol className="mt-3 list-inside list-decimal space-y-2 text-sm leading-6 text-slate-700">
              <li>
                <code>load_agent_skill</code>
              </li>
              <li>
                <code>get_synthetic_sale_listing</code>
              </li>
              <li>
                <code>render_summary_surface</code>
              </li>
            </ol>
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-slate-950">Rendered A2UI card</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              The card appears here after the agent calls{" "}
              <code>render_summary_surface</code>.
            </p>
            <div className="mt-4">
              <GeneratedSurfacePreview messages={agent.messages} />
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}

export function ListingBriefSkillGuidance({
  skill,
  error,
}: {
  skill?: ListingBriefSkillMetadata;
  error?: string;
}) {
  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-slate-950">Available skill</h2>
        {error ? (
          <p role="alert" className="mt-3 text-sm text-rose-700">
            {error}
          </p>
        ) : null}
        {!error && skill ? (
          <div className="mt-3">
            <h3 className="font-mono text-sm font-semibold text-indigo-800">
              {skill.name}
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{skill.description}</p>
          </div>
        ) : null}
        {!error && !skill ? (
          <p role="status" className="mt-3 text-sm text-slate-500">
            The backend has not reported this skill.
          </p>
        ) : null}
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-slate-950">Try it</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Send this prompt in this probe&apos;s chat sidebar:
        </p>
        <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-950 p-4 font-mono text-sm leading-6 text-slate-100">
          Use the listing-brief skill to write a concise factual brief for LISTING-1
          from sample-sale-listings-v1 and show it as an A2UI card.
        </pre>
      </section>
      <section className="rounded-xl bg-slate-50 p-5">
        <h2 className="text-lg font-semibold text-slate-950">
          How this differs from a tool
        </h2>
        <p className="mt-3 text-sm leading-6 text-slate-700">
          The skill supplies the procedure. The listing tool retrieves validated data;
          it does not contain the summarization rules. Skill loading is allowlisted and
          reads Markdown instructions only; it does not execute files or scripts.
        </p>
      </section>
    </div>
  );
}
