"use client";

import { A2UIProvider, A2UIRenderer, useA2UI } from "@copilotkit/a2ui-renderer";
import type { Message } from "@ag-ui/client";
import type { ComponentProps, CSSProperties } from "react";
import { useEffect } from "react";
import { useGeneratedSurfaceUpdates } from "@/hooks/useGeneratedSurfaceUpdates";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import { SANDBOX_A2UI_SURFACE_ID } from "@/lib/a2ui/surfaceConfig";

type GeneratedSurfacePreviewContentProps =
  | {
      messages: Message[];
      operations?: never;
      surfaceId?: string;
      surfaceBootstrap?: {
        protocolVersion: "1.0";
        catalogId: string;
      };
    }
  | {
      messages?: never;
      operations: A2UIOperation[];
      surfaceId: string;
      surfaceBootstrap?: never;
    };

type GeneratedSurfacePreviewProps = GeneratedSurfacePreviewContentProps & {
  catalog?: ComponentProps<typeof A2UIProvider>["catalog"];
  onAction?: ComponentProps<typeof A2UIProvider>["onAction"];
  catalogIdOverride?: string;
  theme?: "light" | "dark";
};

function GeneratedSurfaceRenderer({
  messages,
  catalogIdOverride,
  surfaceId,
  surfaceBootstrap,
}: {
  messages: Message[];
  catalogIdOverride?: string;
  surfaceId: string;
  surfaceBootstrap?: {
    protocolVersion: "1.0";
    catalogId: string;
  };
}) {
  useGeneratedSurfaceUpdates(messages, {
    surfaceId,
    catalogIdOverride,
    surfaceBootstrap,
  });

  return (
    <A2UIRenderer
      surfaceId={surfaceId}
      className="min-h-0 flex-1 overflow-auto"
      fallback={
        <p className="text-sm text-slate-500">
          Ask the agent for a visual summary to generate a surface.
        </p>
      }
    />
  );
}

type SavedSurfaceRendererProps = {
  operations: A2UIOperation[];
  surfaceId: string;
};

function SavedSurfaceRenderer({ operations, surfaceId }: SavedSurfaceRendererProps) {
  const { clearSurfaces, processMessages } = useA2UI();

  useEffect(() => {
    clearSurfaces();
    processMessages(operations);
    return clearSurfaces;
  }, [clearSurfaces, operations, processMessages]);

  return (
    <A2UIRenderer
      surfaceId={surfaceId}
      className="min-h-0 flex-1 overflow-auto"
      fallback={
        <p className="text-sm text-slate-500">Render a saved template to preview it.</p>
      }
    />
  );
}

/** Dedicated preview with state independent from the chat activity renderer. */
export function GeneratedSurfacePreview(props: GeneratedSurfacePreviewProps) {
  const isDark = props.theme === "dark";
  return (
    <div
      className={`flex min-h-[320px] min-w-0 flex-1 flex-col rounded-lg border p-4 shadow-sm ${
        isDark
          ? "border-slate-700 bg-slate-900 text-slate-100"
          : "border-slate-200 bg-white"
      }`}
      style={
        isDark
          ? ({
              "--a2ui-color-surface": "#0f172a",
              "--a2ui-color-border": "#475569",
              "--a2ui-color-muted": "#cbd5e1",
            } as CSSProperties)
          : undefined
      }
    >
      <A2UIProvider catalog={props.catalog} onAction={props.onAction}>
        {props.messages ? (
          <GeneratedSurfaceRenderer
            messages={props.messages}
            catalogIdOverride={props.catalogIdOverride}
            surfaceId={props.surfaceId ?? SANDBOX_A2UI_SURFACE_ID}
            surfaceBootstrap={props.surfaceBootstrap}
          />
        ) : (
          <SavedSurfaceRenderer
            operations={props.operations}
            surfaceId={props.surfaceId}
          />
        )}
      </A2UIProvider>
    </div>
  );
}
