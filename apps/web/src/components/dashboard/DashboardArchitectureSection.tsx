import Link from "next/link";
import { SHARED_COMPONENTS } from "@/lib/services/serviceCatalog";

export default function DashboardArchitectureSection() {
  return (
    <section
      aria-labelledby="components-heading"
      className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_1fr]"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 id="components-heading" className="text-xl font-semibold">
          Shared and external components
        </h2>
        <div className="mt-4 divide-y divide-slate-100">
          {SHARED_COMPONENTS.map((component) => (
            <div key={component.name} className="py-4 first:pt-0 last:pb-0">
              <h3 className="font-medium">{component.name}</h3>
              <p className="mt-1 text-sm text-slate-600">{component.description}</p>
              <p className="mt-2 text-xs text-slate-500">
                Used by {component.usedBy.join(" · ")}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold">How components connect</h2>
        <ol className="mt-4 space-y-3 text-sm text-slate-700">
          <li>
            <span className="font-medium">Browser</span> → Web dashboard → Agent API
            (AG-UI)
          </li>
          <li>
            <span className="font-medium">Codex / MCP clients</span> → Agent Tools MCP →
            Agent API
          </li>
          <li>MCP Inspector → Agent Tools MCP (Streamable HTTP)</li>
          <li>Agent API → Gemini API and shared listing-data</li>
          <li>Agent Tools MCP → shared listing-data</li>
        </ol>
        <nav
          aria-label="Explore spaces"
          className="mt-5 flex flex-wrap gap-x-4 gap-y-2"
        >
          <Link
            href="/probes"
            className="text-sm font-medium text-indigo-700 hover:underline"
          >
            Browse probes →
          </Link>
          <Link
            href="/playgrounds"
            className="text-sm font-medium text-indigo-700 hover:underline"
          >
            Open playgrounds →
          </Link>
          <Link
            href="/references"
            className="text-sm font-medium text-indigo-700 hover:underline"
          >
            Browse references →
          </Link>
          <Link
            href="/integrations"
            className="text-sm font-medium text-indigo-700 hover:underline"
          >
            Open integrations →
          </Link>
        </nav>
      </div>
    </section>
  );
}
