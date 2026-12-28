import { getMermaidDiagramSource } from "@/lib/server/diagrams";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ diagramId: string }> },
) {
  const { diagramId } = await params;
  const diagram = await getMermaidDiagramSource(diagramId);
  if (!diagram) {
    return Response.json({ error: "Diagram not found." }, { status: 404 });
  }

  return Response.json(diagram);
}
