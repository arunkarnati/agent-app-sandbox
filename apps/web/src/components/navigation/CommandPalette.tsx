"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { CommandPaletteResults } from "@/components/navigation/CommandPaletteResults";
import {
  createCommandPaletteModel,
  getNextCommandIndex,
} from "@/components/navigation/commandPaletteModel";
import { GLOBAL_NAVIGATION_TARGETS } from "@/components/navigation/navigationCatalog";
import {
  GLOBAL_SHORTCUTS,
  dispatchPanelShortcut,
  matchesGlobalShortcut,
} from "@/components/navigation/keyboardShortcutCatalog";
import { dispatchStartFreshChatCommand } from "@/components/probes/probeSessionCommandEvents";
import { useServices } from "@/components/services/useServices";
import { useModalDialog } from "@/hooks/useModalDialog";
import { copyTextToClipboard } from "@/lib/browser/clipboard";

type CommandPaletteProps = {
  open: boolean;
  onShowShortcuts: () => void;
  onOpenChange: (open: boolean) => void;
};

export function CommandPalette({
  open,
  onOpenChange,
  onShowShortcuts,
}: CommandPaletteProps) {
  const router = useRouter();
  const pathname = usePathname();
  const {
    data: serviceData,
    loadError: serviceError,
    pendingService,
    onServiceAction,
  } = useServices({ enabled: open });
  const dialogRef = useModalDialog(open);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [commandError, setCommandError] = useState<string>();
  const [commandStatus, setCommandStatus] = useState<string>();
  const model = useMemo(
    () =>
      createCommandPaletteModel({
        query,
        navigationTargets: GLOBAL_NAVIGATION_TARGETS,
        serviceData,
        pendingService,
        includeProbeActions: pathname.startsWith("/probes/"),
      }),
    [pathname, pendingService, query, serviceData],
  );

  useEffect(() => {
    if (open) {
      searchInputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    function handleGlobalShortcut(event: globalThis.KeyboardEvent) {
      if (matchesGlobalShortcut(event, GLOBAL_SHORTCUTS.search)) {
        event.preventDefault();
        onOpenChange(!open);
      }
    }

    window.addEventListener("keydown", handleGlobalShortcut);
    return () => window.removeEventListener("keydown", handleGlobalShortcut);
  }, [onOpenChange, open]);

  function handleDialogClose() {
    setQuery("");
    setActiveIndex(0);
    setCommandError(undefined);
    setCommandStatus(undefined);
    onOpenChange(false);
  }

  function selectCommand(index: number) {
    const command = model.commands[index];
    if (
      !command ||
      ((command.kind === "service" || command.kind === "service-endpoint") &&
        command.disabled)
    ) {
      return;
    }
    setCommandError(undefined);
    setCommandStatus(undefined);

    if (command.kind === "navigation") {
      onOpenChange(false);
      router.push(command.href);
      return;
    }

    if (command.kind === "action") {
      switch (command.action) {
        case "open-chat":
          onOpenChange(false);
          dispatchPanelShortcut("chat");
          return;
        case "toggle-inspector":
          onOpenChange(false);
          dispatchPanelShortcut("inspector");
          return;
        case "show-shortcuts":
          onShowShortcuts();
          return;
        case "start-fresh-chat":
          dispatchStartFreshChatCommand({
            onStarted: () => onOpenChange(false),
            onUnavailable: () =>
              setCommandError(
                "Wait for the current response to finish before starting a fresh chat.",
              ),
          });
          return;
      }
    }

    if (command.kind === "service-endpoint") {
      if (command.action === "open-endpoint") {
        if (!command.href) return;
        onOpenChange(false);
        window.open(command.href, command.target ?? "_blank", "noopener,noreferrer");
        return;
      }

      void copyTextToClipboard(command.endpoint).then(
        () => setCommandStatus(`Copied ${command.label.replace(/^Copy /, "")}.`),
        (error: unknown) =>
          setCommandError(
            error instanceof Error
              ? error.message
              : "Could not copy the service endpoint.",
          ),
      );
      return;
    }

    void onServiceAction(command.serviceId, command.action);
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && model.commands.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => getNextCommandIndex(model.commands, index, 1));
    } else if (event.key === "ArrowUp" && model.commands.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => getNextCommandIndex(model.commands, index, -1));
    } else if (event.key === "Enter" && model.commands.length > 0) {
      event.preventDefault();
      selectCommand(activeIndex);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="command-palette-title"
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClose={handleDialogClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
      className={`${open ? "flex" : "hidden"} fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[min(42rem,calc(100vw-2rem))] max-w-none flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-950 shadow-2xl backdrop:bg-slate-950/40`}
    >
      <div className="border-b border-slate-200 px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="command-palette-title" className="text-sm font-semibold">
            Search pages and services
          </h2>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Close <kbd className="ml-1 rounded border border-slate-200 px-1">Esc</kbd>
          </button>
        </div>
        <label className="mt-4 flex items-center gap-3 rounded-xl border border-slate-300 px-3 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100">
          <span aria-hidden="true" className="text-lg text-slate-400">
            ⌕
          </span>
          <input
            ref={searchInputRef}
            aria-label="Search pages and service commands"
            aria-controls="command-palette-results"
            aria-activedescendant={
              model.commands.length > 0 ? `command-result-${activeIndex}` : undefined
            }
            autoComplete="off"
            className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
              setCommandError(undefined);
              setCommandStatus(undefined);
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search pages, service actions, or endpoints"
            role="combobox"
            value={query}
            aria-expanded="true"
          />
          <kbd className="hidden rounded border border-slate-200 px-1.5 py-0.5 text-xs text-slate-500 sm:inline">
            ⌘ K
          </kbd>
        </label>
      </div>

      <p role="status" className="sr-only">
        {`${model.commands.length} matching ${model.commands.length === 1 ? "command" : "commands"}`}
      </p>
      <CommandPaletteResults
        model={model}
        activeIndex={activeIndex}
        onSelect={selectCommand}
        onHover={setActiveIndex}
      />
      {serviceError ? (
        <p
          role="alert"
          className="border-t border-slate-100 px-5 py-2 text-xs text-rose-700"
        >
          {serviceError}
        </p>
      ) : null}
      {commandError ? (
        <p
          role="alert"
          className="border-t border-slate-100 px-5 py-2 text-xs text-rose-700"
        >
          {commandError}
        </p>
      ) : null}
      {commandStatus ? (
        <p
          role="status"
          className="border-t border-slate-100 px-5 py-2 text-xs text-emerald-700"
        >
          {commandStatus}
        </p>
      ) : null}
      <footer className="border-t border-slate-200 px-5 py-2 text-xs text-slate-500">
        Use ↑ ↓ to move and Enter to run
      </footer>
    </dialog>
  );
}
