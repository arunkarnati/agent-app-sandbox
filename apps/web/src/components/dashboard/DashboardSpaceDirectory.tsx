import Link from "next/link";
import { NAVIGATION_GROUPS } from "@/components/navigation/navigationCatalog";

export function DashboardSpaceDirectory() {
  return (
    <section aria-labelledby="workspace-directory-title" className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="workspace-directory-title" className="text-xl font-semibold">
            Choose a space
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            A space is a self-contained area for one kind of work.
          </p>
        </div>
        <nav aria-label="Other dashboard destinations" className="flex flex-wrap gap-4">
          <Link
            href="/configuration"
            className="rounded-sm text-sm font-medium text-indigo-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Local configuration →
          </Link>
          <Link
            href="/diagrams"
            className="rounded-sm text-sm font-medium text-indigo-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Project diagrams →
          </Link>
        </nav>
      </div>
      <nav
        aria-label="Sandbox workspaces"
        className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
      >
        {NAVIGATION_GROUPS.filter((group) => group.kind === "workspace").map(
          (workspace) => (
            <Link
              key={workspace.href}
              href={workspace.href}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              <h3 className="font-semibold text-slate-950">{workspace.label}</h3>
              <p className="mt-2 text-sm leading-5 text-slate-600">
                {workspace.description}
              </p>
              <span className="mt-3 inline-block text-sm font-medium text-indigo-700">
                Open {workspace.label.toLowerCase()} →
              </span>
            </Link>
          ),
        )}
      </nav>
    </section>
  );
}
