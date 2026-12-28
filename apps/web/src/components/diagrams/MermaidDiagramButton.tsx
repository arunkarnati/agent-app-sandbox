"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MermaidDiagramDialog } from "./MermaidDiagramDialog";
import type { MermaidDiagramId } from "@/lib/diagrams/diagramCatalog";
import { publishMermaidViewerState } from "@/lib/diagrams/mermaidViewerEvents";

type MermaidDiagramButtonProps = {
  diagramId: MermaidDiagramId;
  children?: ReactNode;
  className?: string;
  autoOpen?: boolean;
};

export function MermaidDiagramButton({
  diagramId,
  children = "View diagram",
  className = "font-medium text-indigo-700 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600",
  autoOpen = false,
}: MermaidDiagramButtonProps) {
  const dialogRoot = useRef<Root | null>(null);
  const dialogHost = useRef<HTMLDivElement | null>(null);

  const closeDialog = useCallback(() => {
    if (!dialogRoot.current) {
      return;
    }

    dialogRoot.current?.unmount();
    dialogRoot.current = null;
    dialogHost.current?.remove();
    dialogHost.current = null;
    publishMermaidViewerState(null);
  }, []);

  const openDialog = useCallback(() => {
    if (dialogRoot.current) {
      return;
    }
    const host = document.createElement("div");
    document.body.append(host);
    dialogHost.current = host;
    dialogRoot.current = createRoot(host);
    dialogRoot.current.render(
      <MermaidDiagramDialog diagramId={diagramId} onClose={closeDialog} />,
    );
    publishMermaidViewerState(diagramId);
  }, [closeDialog, diagramId]);

  useEffect(() => {
    if (!autoOpen) {
      return;
    }

    let active = true;
    queueMicrotask(() => {
      if (active) {
        openDialog();
      }
    });

    return () => {
      active = false;
    };
  }, [autoOpen, openDialog]);

  useEffect(
    () => () => {
      const root = dialogRoot.current;
      const host = dialogHost.current;
      dialogRoot.current = null;
      dialogHost.current = null;
      if (root) {
        publishMermaidViewerState(null);
      }
      queueMicrotask(() => {
        root?.unmount();
        host?.remove();
      });
    },
    [],
  );

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={openDialog}
      className={className}
    >
      {children}
    </button>
  );
}
