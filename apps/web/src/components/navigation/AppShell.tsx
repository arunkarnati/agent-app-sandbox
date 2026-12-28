"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { BrowseDialog } from "@/components/navigation/BrowseDialog";
import { CommandPalette } from "@/components/navigation/CommandPalette";
import { KeyboardShortcutsPanel } from "@/components/navigation/KeyboardShortcutsPanel";
import {
  dispatchPanelShortcut,
  PANEL_SHORTCUTS,
  type PanelShortcutTarget,
} from "@/components/navigation/keyboardShortcutCatalog";

type ActiveOverlay = "browse" | "search" | "shortcuts" | null;

export function AppShell({ children }: { children: ReactNode }) {
  const [activeOverlay, setActiveOverlay] = useState<ActiveOverlay>(null);
  const panelShortcutStartedAt = useRef<number | null>(null);
  const setSearchOpen = useCallback((open: boolean) => {
    setActiveOverlay((current) => {
      if (open) return "search";
      return current === "search" ? null : current;
    });
  }, []);
  const setShortcutsOpen = useCallback((open: boolean) => {
    setActiveOverlay((current) => {
      if (open) return "shortcuts";
      return current === "shortcuts" ? null : current;
    });
  }, []);
  const showShortcuts = useCallback(() => {
    setActiveOverlay("shortcuts");
  }, []);
  const setBrowseOpen = useCallback((open: boolean) => {
    setActiveOverlay((current) => {
      if (open) return "browse";
      return current === "browse" ? null : current;
    });
  }, []);

  useEffect(() => {
    function handlePanelShortcutSequence(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey ||
        activeOverlay !== null
      ) {
        panelShortcutStartedAt.current = null;
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest(
          'input, textarea, select, [contenteditable="true"], [role="textbox"]',
        )
      ) {
        panelShortcutStartedAt.current = null;
        return;
      }

      const key = event.key.toLowerCase();
      if (panelShortcutStartedAt.current !== null) {
        const isWithinSequenceWindow =
          Date.now() - panelShortcutStartedAt.current <= 1000;
        panelShortcutStartedAt.current = null;
        if (!isWithinSequenceWindow) return;

        const targetPanel = (
          Object.keys(PANEL_SHORTCUTS) as PanelShortcutTarget[]
        ).find((panel) => PANEL_SHORTCUTS[panel].sequence[1] === key);
        if (targetPanel) {
          event.preventDefault();
          dispatchPanelShortcut(targetPanel);
          return;
        }
      }

      if (key === PANEL_SHORTCUTS.chat.sequence[0]) {
        panelShortcutStartedAt.current = Date.now();
      }
    }

    window.addEventListener("keydown", handlePanelShortcutSequence);
    return () => window.removeEventListener("keydown", handlePanelShortcutSequence);
  }, [activeOverlay]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-slate-50">
      <header className="z-40 flex h-12 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 shadow-sm sm:px-6">
        <Link
          href="/"
          className="rounded-md text-sm font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600"
        >
          Agent Stack Sandbox
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-controls="browse-dialog"
            aria-expanded={activeOverlay === "browse"}
            onClick={() => setBrowseOpen(true)}
            className="flex h-9 items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Browse
          </button>
          <button
            type="button"
            aria-label="Search sandbox pages (Command or Control K)"
            title="Search pages (⌘K / Ctrl+K)"
            onClick={() => setSearchOpen(true)}
            className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-600 hover:border-slate-300 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <span aria-hidden="true" className="text-lg leading-none">
              ⌕
            </span>
            <span>Search</span>
            <kbd className="ml-2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-500">
              ⌘K
            </kbd>
          </button>
          <button
            type="button"
            aria-label="Show keyboard shortcuts (Command or Control Backslash)"
            title="Keyboard shortcuts (⌘\\ / Ctrl+\\)"
            onClick={showShortcuts}
            className="flex h-9 items-center gap-2 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <span
              aria-hidden="true"
              className="flex size-5 items-center justify-center rounded-full border border-slate-300 text-xs font-semibold"
            >
              ?
            </span>
            <span>Shortcuts</span>
            <kbd className="ml-1 hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-500 sm:inline">
              ⌘ \
            </kbd>
          </button>
        </div>
      </header>
      <BrowseDialog open={activeOverlay === "browse"} onOpenChange={setBrowseOpen} />
      <CommandPalette
        open={activeOverlay === "search"}
        onOpenChange={setSearchOpen}
        onShowShortcuts={showShortcuts}
      />
      <KeyboardShortcutsPanel
        open={activeOverlay === "shortcuts"}
        onOpenChange={setShortcutsOpen}
      />
      <div className="min-h-0 min-w-0 flex-1 overflow-auto">{children}</div>
    </div>
  );
}
