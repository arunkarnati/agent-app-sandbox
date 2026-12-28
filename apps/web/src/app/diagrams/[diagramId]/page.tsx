import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MermaidDiagramButton } from "@/components/diagrams/MermaidDiagramButton";
import { PurposeDisclosure } from "@/components/workspace/PurposeDisclosure";
import { getMermaidDiagram } from "@/lib/diagrams/diagramCatalog";

export default function MermaidDiagramPage({
  params,
}: PageProps<"/diagrams/[diagramId]">) {
  return (
    <Suspense
      fallback={
        <main className="min-h-full bg-slate-50 px-6 py-8 sm:px-10 sm:py-12">
          <p className="mx-auto max-w-5xl text-sm text-slate-600">Loading diagram…</p>
        </main>
      }
    >
      <MermaidDiagramDetails params={params} />
    </Suspense>
  );
}

async function MermaidDiagramDetails({
  params,
}: {
  params: Promise<{ diagramId: string }>;
}) {
  const { diagramId } = await params;
  const diagram = getMermaidDiagram(diagramId);
  if (!diagram) {
    notFound();
  }

  return (
    <main className="min-h-full bg-slate-50 px-6 py-8 sm:px-10 sm:py-12">
      <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm text-slate-500">Mermaid diagram</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
          {diagram.title}
        </h1>
        <p className="mt-2 text-sm text-slate-600">{diagram.sourcePath}</p>
        <PurposeDisclosure description={diagram.description} />
        <MermaidDiagramButton
          diagramId={diagram.id}
          autoOpen
          className="mt-6 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Open diagram viewer
        </MermaidDiagramButton>
      </div>
    </main>
  );
}
