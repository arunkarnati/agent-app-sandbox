"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import { getMermaidDiagram } from "@/lib/diagrams/diagramCatalog";
import { renderMermaidDiagram } from "@/lib/diagrams/mermaidRenderer";
import type { MermaidDiagramId } from "@/lib/diagrams/diagramCatalog";

type MermaidDiagramDialogProps = {
  diagramId: MermaidDiagramId;
  onClose: () => void;
};

type DiagramSourceResponse = {
  id: string;
  title: string;
  source: string;
};

type DiagramOffset = { x: number; y: number };

function getDiagramLoadingMessage(error: string | undefined) {
  if (error) return "The diagram could not be loaded. View source is unavailable.";
  return "Loading diagram…";
}

export function MermaidDiagramDialog({
  diagramId,
  onClose,
}: MermaidDiagramDialogProps) {
  const diagram = getMermaidDiagram(diagramId);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ x: number; y: number; offset: DiagramOffset } | null>(
    null,
  );
  const [source, setSource] = useState<string>();
  const [svg, setSvg] = useState<string>();
  const [error, setError] = useState<string>();
  const [showSource, setShowSource] = useState(false);
  const [scale, setScale] = useState(1);
  const [fitScale, setFitScale] = useState(1);
  const [offset, setOffset] = useState<DiagramOffset>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDiagram() {
      try {
        const result = await fetchJsonResponse<DiagramSourceResponse>(
          `/api/diagrams/${diagramId}`,
          { signal: controller.signal },
          "Could not load this diagram's source.",
        );

        setSource(result.source);
        try {
          setSvg(await renderMermaidDiagram(result.source));
        } catch (renderError) {
          setError(
            renderError instanceof Error
              ? renderError.message
              : "Mermaid could not render this diagram.",
          );
          setShowSource(true);
        }
      } catch (loadError) {
        if (controller.signal.aborted) {
          return;
        }
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load this diagram's source.",
        );
      }
    }

    void loadDiagram();
    return () => controller.abort();
  }, [diagramId]);

  useEffect(() => {
    const viewport = viewportRef.current;
    const svgElement = svgRef.current?.querySelector("svg");
    if (!viewport || !svgElement || !svg) {
      return;
    }

    const viewBox = svgElement.getAttribute("viewBox")?.split(/[ ,]+/).map(Number);
    const width =
      viewBox?.[2] || Number.parseFloat(svgElement.getAttribute("width") ?? "");
    const height =
      viewBox?.[3] || Number.parseFloat(svgElement.getAttribute("height") ?? "");
    if (!width || !height) {
      setError(
        "This diagram does not include dimensions Mermaid can fit to the viewer.",
      );
      setShowSource(true);
      return;
    }

    svgElement.setAttribute("width", `${width}px`);
    svgElement.setAttribute("height", `${height}px`);
    svgElement.style.width = `${width}px`;
    svgElement.style.height = `${height}px`;
    svgElement.style.maxWidth = "none";
    svgElement.setAttribute("role", "img");
    svgElement.setAttribute("aria-label", `${diagram?.title ?? "Mermaid"} diagram`);

    const resizeObserver = new ResizeObserver(() => {
      const availableWidth = Math.max(viewport.clientWidth - 48, 1);
      const availableHeight = Math.max(viewport.clientHeight - 48, 1);
      const nextFitScale = Math.min(
        availableWidth / width,
        availableHeight / height,
        1,
      );
      setFitScale(nextFitScale);
      setScale(nextFitScale);
      setOffset({ x: 0, y: 0 });
    });
    resizeObserver.observe(viewport);

    return () => resizeObserver.disconnect();
  }, [diagram?.title, svg]);

  function fitDiagram() {
    setScale(fitScale);
    setOffset({ x: 0, y: 0 });
  }

  function changeZoom(direction: 1 | -1) {
    setScale((currentScale) =>
      Math.min(4, Math.max(0.1, currentScale * (direction > 0 ? 1.25 : 0.8))),
    );
  }

  function startPan(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = { x: event.clientX, y: event.clientY, offset };
    setIsDragging(true);
  }

  function movePan(event: PointerEvent<HTMLDivElement>) {
    if (!dragStart.current) {
      return;
    }
    setOffset({
      x: dragStart.current.offset.x + event.clientX - dragStart.current.x,
      y: dragStart.current.offset.y + event.clientY - dragStart.current.y,
    });
  }

  function stopPan() {
    dragStart.current = null;
    setIsDragging(false);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="mermaid-dialog-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="fixed left-[max(16rem,calc(50vw-32rem))] top-1/2 m-0 h-[min(90dvh,56rem)] w-[min(80rem,calc(100vw-17rem))] max-w-none -translate-y-1/2 overflow-hidden rounded-2xl border border-slate-300 bg-white p-0 text-slate-950 shadow-2xl backdrop:bg-slate-950/35"
    >
      <div className="flex h-full min-h-0 flex-col">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="mermaid-dialog-title" className="text-lg font-semibold">
              {diagram?.title ?? "Mermaid diagram"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Drag to pan. Zoom controls work with a mouse or keyboard.
            </p>
          </div>
          <button
            type="button"
            autoFocus
            aria-label="Close diagram viewer"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-lg text-xl leading-none text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            ×
          </button>
        </header>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-label="Zoom out"
              disabled={!svg || showSource}
              onClick={() => changeZoom(-1)}
              className="size-9 rounded-lg border border-slate-300 text-lg font-medium hover:bg-slate-50 disabled:opacity-40"
            >
              −
            </button>
            <span
              aria-live="polite"
              className="min-w-14 text-center text-sm tabular-nums text-slate-600"
            >
              {Math.round((scale / Math.max(fitScale, 0.01)) * 100)}%
            </span>
            <button
              type="button"
              aria-label="Zoom in"
              disabled={!svg || showSource}
              onClick={() => changeZoom(1)}
              className="size-9 rounded-lg border border-slate-300 text-lg font-medium hover:bg-slate-50 disabled:opacity-40"
            >
              +
            </button>
            <button
              type="button"
              disabled={!svg || showSource}
              onClick={fitDiagram}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Fit / reset
            </button>
          </div>
          <button
            type="button"
            disabled={!source}
            onClick={() => setShowSource((current) => !current)}
            className="rounded-lg px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-40"
          >
            {showSource ? "View diagram" : "View Mermaid source"}
          </button>
        </div>

        {error ? (
          <p
            role="status"
            className="shrink-0 border-b border-amber-200 bg-amber-50 px-5 py-2 text-sm text-amber-900"
          >
            {error}
          </p>
        ) : null}

        {showSource && source && (
          <pre className="min-h-0 flex-1 overflow-auto bg-slate-950 p-5 text-sm leading-6 text-slate-100">
            <code>{source}</code>
          </pre>
        )}
        {(!showSource || !source) && (
          <div
            ref={viewportRef}
            aria-label="Diagram canvas. Drag to pan. Use the zoom controls to change scale."
            className={`relative min-h-0 flex-1 overflow-hidden bg-slate-50 touch-none ${
              isDragging ? "cursor-grabbing" : "cursor-grab"
            }`}
            onPointerDown={startPan}
            onPointerMove={movePan}
            onPointerUp={stopPan}
            onPointerCancel={stopPan}
            onLostPointerCapture={stopPan}
          >
            {svg ? (
              <div
                ref={svgRef}
                aria-hidden="false"
                className="absolute left-1/2 top-1/2"
                style={{
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${scale})`,
                  transformOrigin: "center",
                }}
                dangerouslySetInnerHTML={{ __html: svg }}
              />
            ) : (
              <p
                role="status"
                className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-slate-600"
              >
                {getDiagramLoadingMessage(error)}
              </p>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
