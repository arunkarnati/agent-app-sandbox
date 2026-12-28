import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MarkdownDocument } from "@/components/diagrams/MarkdownDocument";
import { RelatedPages } from "@/components/navigation/RelatedPages";
import { getRelatedPages } from "@/components/navigation/relatedPageCatalog";
import { PurposeDisclosure } from "@/components/workspace/PurposeDisclosure";
import { getServiceGuide } from "@/lib/server/serviceGuides";

export default function ServiceGuidePage({
  params,
}: PageProps<"/service-guides/[serviceId]">) {
  return (
    <main className="min-h-full bg-slate-50 px-4 py-6 sm:px-8 sm:py-10">
      <Suspense
        fallback={
          <p className="mx-auto max-w-4xl text-sm text-slate-600">Loading guide…</p>
        }
      >
        <ServiceGuide params={params} />
      </Suspense>
    </main>
  );
}

async function ServiceGuide({ params }: { params: Promise<{ serviceId: string }> }) {
  const { serviceId } = await params;
  const guide = await getServiceGuide(serviceId);
  if (!guide) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-4xl">
      <p className="mb-4 truncate text-sm text-slate-500">
        {guide.serviceName} · {guide.sourcePath}
      </p>
      <PurposeDisclosure description={guide.description} />
      <article className="service-guide-markdown rounded-2xl border border-slate-200 bg-white px-5 py-6 shadow-sm sm:px-9 sm:py-10">
        <MarkdownDocument sourcePath={guide.sourcePath} markdown={guide.markdown} />
      </article>
      <div className="mt-6">
        <RelatedPages links={getRelatedPages("service", serviceId)} />
      </div>
    </div>
  );
}
