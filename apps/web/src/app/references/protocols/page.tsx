import { WorkspaceHeader } from "@/components/workspace/WorkspaceHeader";
import { ProtocolExplorer } from "@/components/references/ProtocolExplorer";
import { RelatedPages } from "@/components/navigation/RelatedPages";
import { getRelatedPages } from "@/components/navigation/relatedPageCatalog";
import { REFERENCE_PURPOSE_CATALOG } from "@/lib/references/referenceCatalog";

export default function ProtocolReferencePage() {
  return (
    <main className="min-h-full bg-slate-50 px-5 py-8 text-slate-950 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <WorkspaceHeader
          eyebrow="References"
          title="Protocol Explorer"
          description={REFERENCE_PURPOSE_CATALOG.protocols}
        />
        <ProtocolExplorer />
        <RelatedPages links={getRelatedPages("reference", "protocols")} />
      </div>
    </main>
  );
}
