import "server-only";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { getMermaidDiagram } from "@/lib/diagrams/diagramCatalog";

const REPOSITORY_ROOT = resolve(process.cwd(), "../..");

export async function getMermaidDiagramSource(id: string) {
  const diagram = getMermaidDiagram(id);
  if (!diagram) {
    return undefined;
  }

  const source = await readFile(
    resolve(/* turbopackIgnore: true */ REPOSITORY_ROOT, diagram.sourcePath),
    "utf8",
  );
  return { id: diagram.id, title: diagram.title, source };
}
