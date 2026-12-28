import Link from "next/link";
import { PurposeDisclosure } from "@/components/workspace/PurposeDisclosure";
import {
  DIAGRAM_DIRECTORY_DESCRIPTION,
  MERMAID_DIAGRAMS,
} from "@/lib/diagrams/diagramCatalog";

export default function MermaidDiagramsPage() {
  return (
    <main className="min-h-full bg-slate-50 px-6 py-8 sm:px-10 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
            Project diagrams
          </h1>
          <PurposeDisclosure description={DIAGRAM_DIRECTORY_DESCRIPTION} />
        </header>

        <ul className="grid gap-3 sm:grid-cols-2">
          {MERMAID_DIAGRAMS.map(({ id, title, description, sourcePath }) => (
            <li
              key={id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <Link
                href={`/diagrams/${id}`}
                className="text-left text-base font-medium text-indigo-700 hover:text-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                {title}
              </Link>
              <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>
              <p className="mt-1 text-xs text-slate-500">{sourcePath}</p>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
