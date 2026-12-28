import Link from "next/link";
import { RelatedPages } from "@/components/navigation/RelatedPages";
import { getRelatedPages } from "@/components/navigation/relatedPageCatalog";
import { WorkspaceHeader } from "@/components/workspace/WorkspaceHeader";
import {
  REFERENCE_CATALOG,
  REFERENCE_PURPOSE_CATALOG,
} from "@/lib/references/referenceCatalog";

export default function ReferencesPage() {
  return (
    <main className="min-h-full bg-slate-50 px-5 py-8 text-slate-950 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-7xl">
        <WorkspaceHeader
          eyebrow="Developer reference"
          title="References"
          description={REFERENCE_PURPOSE_CATALOG.directory}
        />

        <div className="mt-8 space-y-8">
          {[
            {
              id: "reference",
              title: "Interactive references",
              description: "Explore specifications and inspect app behavior.",
            },
            {
              id: "guide",
              title: "Project guides",
              description:
                "Read how-to guides, workflow explanations, and project policies.",
            },
          ].map((section) => {
            const references = REFERENCE_CATALOG.filter(
              (reference) => reference.category === section.id,
            );
            if (references.length === 0) return null;

            return (
              <section key={section.id} aria-labelledby={`references-${section.id}`}>
                <h2
                  id={`references-${section.id}`}
                  className="text-xl font-semibold text-slate-950"
                >
                  {section.title}
                </h2>
                <p className="mt-1 text-sm text-slate-600">{section.description}</p>
                <nav
                  aria-label={section.title}
                  className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {references.map((reference) => (
                    <Link
                      key={reference.id}
                      href={reference.href}
                      prefetch={false}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      <h3 className="font-semibold text-slate-950">
                        {reference.title}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-slate-600">
                        {reference.description}
                      </p>
                    </Link>
                  ))}
                </nav>
              </section>
            );
          })}
        </div>
        <div className="mt-8">
          <RelatedPages links={getRelatedPages("index", "references")} />
        </div>
      </div>
    </main>
  );
}
