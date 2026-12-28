"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { RelatedPages } from "@/components/navigation/RelatedPages";
import { getRelatedPages } from "@/components/navigation/relatedPageCatalog";
import { WorkspaceHeader } from "@/components/workspace/WorkspaceHeader";
import { PLAYGROUND_SPACES } from "./playgroundCatalog";
import { PLAYGROUND_DIRECTORY_DESCRIPTION } from "./playgroundSpaceMetadata";

export function PlaygroundWorkspace({ spaceId }: { spaceId?: string }) {
  const router = useRouter();
  const activeSpace = PLAYGROUND_SPACES.find(({ id }) => id === spaceId);
  const ActiveSpace = activeSpace?.component;

  return (
    <main className="min-h-full bg-slate-50 px-5 py-8 text-slate-950 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-7xl">
        <WorkspaceHeader
          eyebrow="Standalone previews"
          title={activeSpace?.title ?? "Playground spaces"}
          description={activeSpace?.description ?? PLAYGROUND_DIRECTORY_DESCRIPTION}
        >
          {activeSpace && PLAYGROUND_SPACES.length > 1 ? (
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Playground space
              <select
                value={activeSpace.id}
                onChange={(event) =>
                  router.push(`/playgrounds/${event.currentTarget.value}`)
                }
                className="min-w-56 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                {PLAYGROUND_SPACES.map(({ id, title }) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </WorkspaceHeader>

        {activeSpace && ActiveSpace ? (
          <div className="mt-8 space-y-6">
            <ActiveSpace />
            <RelatedPages links={getRelatedPages("playground", activeSpace.id)} />
          </div>
        ) : (
          <nav
            aria-label="Playground spaces"
            className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {PLAYGROUND_SPACES.map((space) => (
              <Link
                key={space.id}
                href={`/playgrounds/${space.id}`}
                prefetch={false}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <h2 className="font-semibold text-slate-950">{space.title}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {space.description}
                </p>
              </Link>
            ))}
          </nav>
        )}
        {!activeSpace ? (
          <div className="mt-8">
            <RelatedPages links={getRelatedPages("index", "playgrounds")} />
          </div>
        ) : null}
      </div>
    </main>
  );
}
