import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PlaygroundWorkspace } from "@/components/playground/PlaygroundWorkspace";
import { PLAYGROUND_SPACE_METADATA } from "@/components/playground/playgroundSpaceMetadata";

export function generateStaticParams() {
  return PLAYGROUND_SPACE_METADATA.map(({ id: spaceId }) => ({ spaceId }));
}

const LEGACY_PLAYGROUND_MODES: Record<string, string> = {
  "a2ui-express-editor": "express",
  "a2ui-snapshots": "snapshots",
  "streaming-a2ui": "streaming",
};

export default function PlaygroundSpacePage({
  params,
}: PageProps<"/playgrounds/[spaceId]">) {
  return (
    <Suspense
      fallback={
        <main className="min-h-full bg-slate-50 px-5 py-8 sm:px-8 sm:py-10">
          <p className="mx-auto max-w-7xl text-sm text-slate-600">
            Loading playground…
          </p>
        </main>
      }
    >
      <PlaygroundSpaceDetails params={params} />
    </Suspense>
  );
}

async function PlaygroundSpaceDetails({
  params,
}: {
  params: Promise<{ spaceId: string }>;
}) {
  const { spaceId } = await params;
  const legacyMode = LEGACY_PLAYGROUND_MODES[spaceId];
  if (legacyMode) {
    redirect(`/playgrounds/a2ui-lab?mode=${legacyMode}`);
  }
  if (!PLAYGROUND_SPACE_METADATA.some((space) => space.id === spaceId)) {
    notFound();
  }

  return <PlaygroundWorkspace spaceId={spaceId} />;
}
