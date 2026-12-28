import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MarkdownDocument } from "@/components/diagrams/MarkdownDocument";
import { PurposeDisclosure } from "@/components/workspace/PurposeDisclosure";
import { getReferenceDocumentPurpose } from "@/lib/markdown/documentCatalog";
import { getReferenceDocument } from "@/lib/server/referenceDocuments";

export default function ReferenceDocumentPage({
  params,
}: PageProps<"/docs/[...slug]">) {
  return (
    <Suspense
      fallback={
        <main className="min-h-full bg-slate-50 px-4 py-6 sm:px-8 sm:py-10">
          <p className="mx-auto max-w-4xl text-sm text-slate-600">Loading reference…</p>
        </main>
      }
    >
      <ReferenceDocument params={params} />
    </Suspense>
  );
}

async function ReferenceDocument({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const sourcePath = `docs/${slug.join("/")}`;
  const document = await getReferenceDocument(sourcePath);
  if (!document) {
    notFound();
  }
  const purpose = getReferenceDocumentPurpose(sourcePath);
  if (!purpose) {
    throw new Error(
      `Reference document ${sourcePath} is missing a purpose description.`,
    );
  }

  return (
    <main className="min-h-full bg-slate-50 px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto mb-4 max-w-4xl">
        <PurposeDisclosure description={purpose} />
      </div>
      <article className="service-guide-markdown mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white px-5 py-6 shadow-sm sm:px-9 sm:py-10">
        <p className="mb-4 truncate text-sm text-slate-500">{document.sourcePath}</p>
        <MarkdownDocument
          sourcePath={document.sourcePath}
          markdown={document.markdown}
        />
      </article>
    </main>
  );
}
