import type { MermaidDiagramId } from "@/lib/diagrams/diagramCatalog";

export const MERMAID_VIEWER_STATE_EVENT = "mermaid-viewer-state";

export function publishMermaidViewerState(diagramId: MermaidDiagramId | null) {
  window.dispatchEvent(
    new CustomEvent<MermaidDiagramId | null>(MERMAID_VIEWER_STATE_EVENT, {
      detail: diagramId,
    }),
  );
}
