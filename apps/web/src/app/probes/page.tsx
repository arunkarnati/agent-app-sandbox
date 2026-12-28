import { ProbeDirectory } from "@/components/probes/ProbeDirectory";
import { RelatedPages } from "@/components/navigation/RelatedPages";
import { getRelatedPages } from "@/components/navigation/relatedPageCatalog";
import { PurposeDisclosure } from "@/components/workspace/PurposeDisclosure";
import { PROBE_DIRECTORY_DESCRIPTION } from "@/lib/probes/probeCatalog";

export default function ProbeIndexPage() {
  return (
    <main className="min-h-full bg-slate-50 px-6 py-12 text-slate-950 sm:px-10">
      <div className="mx-auto max-w-5xl">
        <header className="max-w-2xl">
          <p className="mt-8 text-sm font-semibold uppercase tracking-[0.18em] text-indigo-700">
            Interactive probe workspace
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
            Explore probes
          </h1>
          <PurposeDisclosure description={PROBE_DIRECTORY_DESCRIPTION} />
        </header>

        <div className="mt-10">
          <ProbeDirectory />
        </div>
        <div className="mt-8">
          <RelatedPages links={getRelatedPages("index", "probes")} />
        </div>
      </div>
    </main>
  );
}
