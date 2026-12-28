"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PROBE_CATALOG } from "@/lib/probes/probeCatalog";

const PROBE_CATEGORIES = [
  { id: "a2ui", title: "A2UI" },
  { id: "agent-workflows", title: "Agent workflows" },
  { id: "services", title: "Services and protocols" },
] as const;

export function ProbeDirectory() {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleProbes = useMemo(
    () =>
      new Set(
        PROBE_CATALOG.filter((probe) =>
          [probe.title, probe.description, ...probe.keywords]
            .join(" ")
            .toLocaleLowerCase()
            .includes(normalizedQuery),
        ).map((probe) => probe.href),
      ),
    [normalizedQuery],
  );

  return (
    <div>
      <div className="max-w-xl">
        <label htmlFor="probe-search" className="text-sm font-medium text-slate-800">
          Find a probe by task
        </label>
        <input
          id="probe-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Try “replay”, “approve a tool”, or “A2UI template”"
          className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
        />
        <p role="status" className="mt-2 text-xs text-slate-500">
          {visibleProbes.size} {visibleProbes.size === 1 ? "probe" : "probes"} found
        </p>
      </div>

      <div className="mt-8 space-y-10">
        {PROBE_CATEGORIES.map(({ id, title }) => {
          const probes = PROBE_CATALOG.filter(
            (probe) => probe.category === id && visibleProbes.has(probe.href),
          );
          if (probes.length === 0) return null;

          return (
            <section key={id} aria-labelledby={`probe-category-${id}`}>
              <h2
                id={`probe-category-${id}`}
                className="mb-4 text-xl font-semibold tracking-tight"
              >
                {title}
              </h2>
              <nav aria-label={title} className="grid gap-5 md:grid-cols-2">
                {probes.map(({ href, title: probeTitle, description }) => (
                  <Link
                    key={href}
                    href={href}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
                  >
                    <h3 className="text-lg font-semibold">{probeTitle}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {description}
                    </p>
                    <span className="mt-5 inline-block text-sm font-medium text-indigo-700">
                      Open probe →
                    </span>
                  </Link>
                ))}
              </nav>
            </section>
          );
        })}
        {visibleProbes.size === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
            No probes match that task. Try a tool name, protocol, or action such as
            “replay” or “upload”.
          </p>
        ) : null}
      </div>
    </div>
  );
}
